package yungquake

import cats.effect.{IO, Ref}
import java.time.Instant

final class FakeRepo(events: Ref[IO, List[SeismicEvent]], val users: List[(Long, Double, Double)]) extends Repo:
  private def km(lat1: Double, lng1: Double, lat2: Double, lng2: Double) =
    val r = (d: Double) => math.toRadians(d)
    val h = math.pow(math.sin(r(lat2 - lat1) / 2), 2) + math.cos(r(lat1)) * math.cos(r(lat2)) * math.pow(math.sin(r(lng2 - lng1) / 2), 2)
    12742 * math.asin(math.sqrt(h))
  def createEvent(m: Double, lat: Double, lng: Double, at: Instant) =
    events.modify { es =>
      val e = SeismicEvent(es.size + 1L, m, lat, lng, at)
      (e :: es, e)
    }
  def findEvent(id: Long) = events.get.map(_.find(_.id == id))
  def majorEvents(min: Double, limit: Int) = events.get.map(_.filter(_.magnitude >= min).take(limit))
  def usersWithin(lat: Double, lng: Double, meters: Double) = IO.pure(users.collect { case (id, la, ln) if km(lat, lng, la, ln) * 1000 <= meters => id })
  def addPetReport(a: String, lat: Double, lng: Double) = IO.unit
  def petCells(min: Int) = IO.pure(Nil)
  def addSignal(l: Double, lat: Double, lng: Double) = IO.unit
  def signalCells(min: Int) = IO.pure(Nil)
  def addFelt(e: Long, i: Int, b: Option[String], lat: Double, lng: Double, at: Instant, media: Option[(String, String)]) = IO.pure(1L)
  def feltForEvent(e: Long) = IO.pure(Nil)
  def replayFelt(e: Long) = IO.pure(Nil)
  def resilienceRows = IO.pure(Nil)

object FakeRepo:
  def make(users: List[(Long, Double, Double)] = Nil): IO[FakeRepo] = Ref.of[IO, List[SeismicEvent]](Nil).map(new FakeRepo(_, users))
