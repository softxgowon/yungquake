package yungquake

import cats.effect.std.Queue
import cats.effect.{IO, IOApp, Resource}
import cats.syntax.all.*
import com.comcast.ip4s.{Host, Port}
import doobie.hikari.HikariTransactor
import fs2.concurrent.Topic
import fs2.io.file.Path
import java.time.Instant
import org.flywaydb.core.Flyway
import org.http4s.ember.server.EmberServerBuilder
import org.http4s.implicits.*

final case class Config(jdbcUrl: String, user: String, password: String, port: Int, mediaDir: String, seed: Boolean, adminToken: Option[String])
object Config:
  private def env(k: String, d: String) = sys.env.getOrElse(k, d)
  def fromEnv: Config = Config(env("JDBC_URL", "jdbc:postgresql://localhost:5432/yungquake"), env("DB_USER", "postgres"),
    env("DB_PASSWORD", "yungquake"), env("PORT", "8080").toInt, env("MEDIA_DIR", "media"), env("SEED", "true") == "true", sys.env.get("ADMIN_TOKEN"))

object Seeds:
  private val demo = List(
    (9.1, 142.37, 38.30, Instant.parse("2011-03-11T05:46:23Z"), List((140.87, 38.27, 5, 40), (139.69, 35.69, 4, 95), (135.50, 34.69, 3, 150), (141.35, 43.06, 3, 210), (130.40, 33.59, 2, 330))),
    (7.8, 37.03, 37.17, Instant.parse("2023-02-06T01:17:35Z"), List((36.17, 37.07, 5, 25), (37.38, 37.06, 5, 35), (32.86, 39.93, 3, 140), (28.98, 41.01, 2, 260), (35.32, 37.0, 4, 70))),
  )
  def run(repo: Repo): IO[Unit] =
    repo.majorEvents(6.0, 1).flatMap { existing =>
      if existing.nonEmpty then IO.unit
      else demo.traverse_ { case (mag, lng, lat, at, felt) =>
        repo.createEvent(mag, lat, lng, at).flatMap(e => felt.traverse_ { case (fl, fa, i, off) =>
          repo.addFelt(e.id, i, Some("apartment_complex"), fa, fl, at.plusSeconds(off), None) })
      }
    }

object Main extends IOApp.Simple:
  def run: IO[Unit] =
    val cfg = Config.fromEnv
    val app = for
      _ <- Resource.eval(IO.blocking(Flyway.configure().dataSource(cfg.jdbcUrl, cfg.user, cfg.password).load().migrate()))
      ec <- Resource.eval(IO.executionContext)
      xa <- HikariTransactor.newHikariTransactor[IO]("org.postgresql.Driver", cfg.jdbcUrl, cfg.user, cfg.password, ec)
      repo = DoobieRepo(xa)
      _ <- Resource.eval(IO.whenA(cfg.seed)(Seeds.run(repo)))
      queue <- Resource.eval(Queue.unbounded[IO, Long])
      topic <- Resource.eval(Topic[IO, Envelope])
      events = EventService(repo, queue)
      _ <- NotifyWorker.run(repo, topic, queue).background
      media = Path(cfg.mediaDir)
      _ <- EmberServerBuilder.default[IO].withHost(Host.fromString("0.0.0.0").get).withPort(Port.fromInt(cfg.port).get)
        .withHttpWebSocketApp(wsb => (Api.http(repo, events, media, cfg.adminToken) <+> Api.ws(topic, wsb)).orNotFound).build
    yield ()
    app.useForever
