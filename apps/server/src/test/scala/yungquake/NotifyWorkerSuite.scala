package yungquake

import cats.effect.IO
import cats.effect.std.Queue
import java.time.Instant
import munit.CatsEffectSuite

class NotifyWorkerSuite extends CatsEffectSuite:
  private val users = List((1L, 59.45, 24.80), (2L, 10.0, 100.0))

  test("создание события ставит его в очередь рассылки") {
    for
      repo <- FakeRepo.make(users)
      queue <- Queue.unbounded[IO, Long]
      event <- EventService(repo, queue).create(4.0, 59.43, 24.75, Instant.now)
      queued <- queue.take
    yield assertEquals(queued, event.id)
  }

  test("магнитуда вне диапазона отклоняется") {
    for
      repo <- FakeRepo.make()
      queue <- Queue.unbounded[IO, Long]
      result <- EventService(repo, queue).create(11.0, 0, 0, Instant.now).attempt
    yield assert(result.isLeft)
  }

  test("пуш получают общий поток и пользователи внутри радиуса") {
    for
      repo <- FakeRepo.make(users)
      event <- repo.createEvent(4.0, 59.43, 24.75, Instant.now)
      streams <- NotifyWorker.envelopes(repo, event).map(_.map(_.stream))
    yield assertEquals(streams, List("quakes", "user_1"))
  }
