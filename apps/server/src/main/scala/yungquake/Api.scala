package yungquake

import cats.effect.IO
import cats.syntax.all.*
import fs2.{Chunk, Stream}
import fs2.concurrent.Topic
import fs2.io.file.{Files, Path}
import io.circe.syntax.*
import java.time.Instant
import java.util.UUID
import org.http4s.*
import org.http4s.circe.CirceEntityCodec.given
import org.http4s.dsl.io.*
import org.http4s.multipart.Multipart
import org.http4s.server.websocket.WebSocketBuilder2
import org.http4s.websocket.WebSocketFrame
import org.typelevel.ci.CIString

object Api:
  private val MaxMedia = 15 * 1024 * 1024
  private val SafeName = "[A-Za-z0-9._-]+".r
  private def brief(e: SeismicEvent) = EventBrief(e.id, e.magnitude, e.lat, e.lng, e.occurredAt.toString)
  private def text(m: Multipart[IO], name: String): IO[Option[String]] = m.parts.find(_.name.contains(name)).traverse(_.bodyText.compile.string)

  def http(repo: Repo, events: EventService, mediaDir: Path, adminToken: Option[String]): HttpRoutes[IO] = HttpRoutes.of[IO] {
    case GET -> Root / "api" / "v1" / "pet_reports" => repo.petCells(3).flatMap(Ok(_))
    case req @ POST -> Root / "api" / "v1" / "pet_reports" =>
      req.as[NewPetReport].flatMap(b => if Animals(b.animal) then repo.addPetReport(b.animal, b.lat, b.lng) *> Created() else UnprocessableEntity("unknown animal"))

    case GET -> Root / "api" / "v1" / "shadow_signals" => repo.signalCells(5).flatMap(Ok(_))
    case req @ POST -> Root / "api" / "v1" / "shadow_signals" =>
      req.as[NewSignal].flatMap(b => if b.level >= 0 && b.level <= 100 then repo.addSignal(b.level, b.lat, b.lng) *> Created() else UnprocessableEntity("level out of range"))

    case GET -> Root / "api" / "v1" / "seismic_events" => repo.majorEvents(6.0, 20).map(_.map(brief)).flatMap(Ok(_))
    case req @ POST -> Root / "api" / "v1" / "seismic_events" =>
      adminToken match
        case None => NotFound()
        case Some(token) if !req.headers.get(CIString("X-Admin-Token")).exists(_.head.value == token) => Forbidden()
        case Some(_) =>
          req.as[NewEvent].flatMap(b => events.create(b.magnitude, b.lat, b.lng, Instant.now).flatMap(e => Created(brief(e))))
            .handleErrorWith { case _: IllegalArgumentException => UnprocessableEntity("magnitude must be between 0 and 10") }

    case GET -> Root / "api" / "v1" / "seismic_events" / LongVar(id) / "replay" =>
      repo.findEvent(id).flatMap {
        case Some(e) => repo.replayFelt(id).flatMap(felt => Ok(Replay(brief(e), felt)))
        case None => NotFound()
      }

    case GET -> Root / "api" / "v1" / "seismic_events" / LongVar(id) / "felt_reports" => repo.feltForEvent(id).flatMap(Ok(_))
    case req @ POST -> Root / "api" / "v1" / "seismic_events" / LongVar(id) / "felt_reports" =>
      repo.findEvent(id).flatMap {
        case None => NotFound()
        case Some(_) => req.decode[Multipart[IO]] { m =>
          for
            i <- text(m, "intensity"); b <- text(m, "building_type"); la <- text(m, "lat"); ln <- text(m, "lng")
            res <- (i.flatMap(_.toIntOption), la.flatMap(_.toDoubleOption), ln.flatMap(_.toDoubleOption)) match
              case (Some(intensity), Some(lat), Some(lng)) if (1 to 5).contains(intensity) && b.forall(Buildings) =>
                saveMedia(m, mediaDir).flatMap {
                  case Left(err) => UnprocessableEntity(err)
                  case Right(media) =>
                    repo.addFelt(id, intensity, b, lat, lng, Instant.now, media)
                      .flatMap(newId => repo.feltForEvent(id).map(_.find(_.id == newId)))
                      .flatMap(_.fold(InternalServerError())(out => Created(out)))
                }
              case _ => UnprocessableEntity("invalid intensity, building_type or coordinates")
          yield res
        }
      }

    case GET -> Root / "api" / "v1" / "resilience" => repo.resilienceRows.map(ResilienceScore(_)).flatMap(Ok(_))

    case req @ GET -> Root / "api" / "v1" / "media" / name if SafeName.matches(name) =>
      StaticFile.fromPath(mediaDir / name, Some(req)).getOrElseF(NotFound())
  }

  private def saveMedia(m: Multipart[IO], dir: Path): IO[Either[String, Option[(String, String)]]] =
    m.parts.find(_.name.contains("media")) match
      case None => IO.pure(Right(None))
      case Some(part) =>
        val mt = part.contentType.map(_.mediaType)
        if !mt.exists(t => t.mainType == "audio" || t.mainType == "video") then IO.pure(Left("media must be audio or video"))
        else
          part.body.take(MaxMedia + 1L).compile.to(Chunk).flatMap { bytes =>
            if bytes.size > MaxMedia then IO.pure(Left("media is too large"))
            else
              val t = mt.get
              val name = s"${UUID.randomUUID}.${t.subType.toLowerCase.replaceAll("[^a-z0-9]", "")}"
              Files[IO].createDirectories(dir) *> Stream.chunk(bytes).through(Files[IO].writeAll(dir / name)).compile.drain
                .as(Right(Some(name -> s"${t.mainType}/${t.subType}")))
          }

  def ws(topic: Topic[IO, Envelope], wsb: WebSocketBuilder2[IO]): HttpRoutes[IO] =
    def socket(stream: String) = wsb.build(
      send = topic.subscribe(64).filter(_.stream == stream).map(e => WebSocketFrame.Text(e.payload.asJson.noSpaces)),
      receive = _.drain,
    )
    HttpRoutes.of[IO] {
      case GET -> Root / "ws" / "quakes" => socket("quakes")
      case GET -> Root / "ws" / "users" / LongVar(id) => socket(s"user_$id")
    }
