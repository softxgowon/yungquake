package yungquake

import cats.effect.IO
import cats.effect.std.Queue
import fs2.io.file.Path
import munit.CatsEffectSuite
import org.http4s.*
import org.http4s.circe.CirceEntityCodec.given
import org.http4s.implicits.*

class ApiSuite extends CatsEffectSuite:
  private def call(req: Request[IO], token: Option[String] = None) =
    for
      repo <- FakeRepo.make()
      queue <- Queue.unbounded[IO, Long]
      res <- Api.http(repo, EventService(repo, queue), Path("target/test-media"), token).orNotFound.run(req)
    yield res

  test("неизвестное животное отклоняется") {
    call(Request[IO](Method.POST, uri"/api/v1/pet_reports").withEntity(NewPetReport("dragon", 1, 1))).map(r => assertEquals(r.status, Status.UnprocessableEntity))
  }

  test("известное животное принимается") {
    call(Request[IO](Method.POST, uri"/api/v1/pet_reports").withEntity(NewPetReport("cat", 59.4, 24.7))).map(r => assertEquals(r.status, Status.Created))
  }

  test("уровень сигнала вне диапазона отклоняется") {
    call(Request[IO](Method.POST, uri"/api/v1/shadow_signals").withEntity(NewSignal(500, 1, 1))).map(r => assertEquals(r.status, Status.UnprocessableEntity))
  }

  test("replay неизвестного события возвращает 404") {
    call(Request[IO](Method.GET, uri"/api/v1/seismic_events/999/replay")).map(r => assertEquals(r.status, Status.NotFound))
  }

  test("список крупных событий пуст без данных") {
    call(Request[IO](Method.GET, uri"/api/v1/seismic_events")).flatMap(_.as[List[EventBrief]]).map(l => assertEquals(l, Nil))
  }

  test("создание события выключено без admin token") {
    call(Request[IO](Method.POST, uri"/api/v1/seismic_events").withEntity(NewEvent(6.5, 1, 1))).map(r => assertEquals(r.status, Status.NotFound))
  }

  test("создание события требует верный заголовок") {
    call(Request[IO](Method.POST, uri"/api/v1/seismic_events").withEntity(NewEvent(6.5, 1, 1)), Some("secret")).map(r => assertEquals(r.status, Status.Forbidden))
  }

  test("создание события с верным токеном возвращает 201") {
    val req = Request[IO](Method.POST, uri"/api/v1/seismic_events", headers = Headers("X-Admin-Token" -> "secret")).withEntity(NewEvent(6.5, 1, 1))
    call(req, Some("secret")).map(r => assertEquals(r.status, Status.Created))
  }
