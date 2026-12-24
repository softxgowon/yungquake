package yungquake

import cats.effect.IO
import cats.effect.std.Queue
import cats.syntax.all.*
import fs2.Stream
import fs2.concurrent.Topic
import java.time.Instant

final class EventService(repo: Repo, queue: Queue[IO, Long]):
  def create(magnitude: Double, lat: Double, lng: Double, at: Instant): IO[SeismicEvent] =
    IO.raiseWhen(magnitude < 0 || magnitude > 10)(IllegalArgumentException("magnitude must be between 0 and 10")) *>
      repo.createEvent(magnitude, lat, lng, at).flatTap(e => queue.offer(e.id))

object NotifyWorker:
  def envelopes(repo: Repo, e: SeismicEvent): IO[List[Envelope]] =
    val payload = QuakePayload("quake", e.id.toString, e.magnitude, e.lat, e.lng, e.occurredAt.toEpochMilli)
    repo.usersWithin(e.lat, e.lng, e.radiusKm * 1000).map(ids => Envelope("quakes", payload) :: ids.map(id => Envelope(s"user_$id", payload)))

  def run(repo: Repo, topic: Topic[IO, Envelope], queue: Queue[IO, Long]): IO[Unit] =
    Stream.fromQueueUnterminated(queue).evalMap(repo.findEvent).unNone.evalMap(envelopes(repo, _))
      .flatMap(Stream.emits).through(topic.publish).compile.drain
