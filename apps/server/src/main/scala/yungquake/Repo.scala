package yungquake

import cats.effect.IO
import java.time.Instant

trait Repo:
  def createEvent(magnitude: Double, lat: Double, lng: Double, at: Instant): IO[SeismicEvent]
  def findEvent(id: Long): IO[Option[SeismicEvent]]
  def majorEvents(minMagnitude: Double, limit: Int): IO[List[SeismicEvent]]
  def usersWithin(lat: Double, lng: Double, meters: Double): IO[List[Long]]
  def addPetReport(animal: String, lat: Double, lng: Double): IO[Unit]
  def petCells(minReports: Int): IO[List[PetCell]]
  def addSignal(level: Double, lat: Double, lng: Double): IO[Unit]
  def signalCells(minDevices: Int): IO[List[ShadowCell]]
  def addFelt(eventId: Long, intensity: Int, building: Option[String], lat: Double, lng: Double, feltAt: Instant, media: Option[(String, String)]): IO[Long]
  def feltForEvent(eventId: Long): IO[List[FeltOut]]
  def replayFelt(eventId: Long): IO[List[ReplayFelt]]
  def resilienceRows: IO[List[ResilienceScore.Row]]
