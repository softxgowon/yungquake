package yungquake

import cats.effect.IO
import doobie.*
import doobie.implicits.*
import doobie.postgres.implicits.*
import java.time.Instant

final class DoobieRepo(xa: Transactor[IO]) extends Repo:
  private type EvRow = (Long, Double, Double, Double, Instant)
  private val eventCols = fr"id, magnitude::float8, ST_Y(epicenter::geometry), ST_X(epicenter::geometry), occurred_at"
  private def pt(lat: Double, lng: Double): Fragment = fr"ST_SetSRID(ST_MakePoint($lng, $lat), 4326)::geography"
  private def event(r: EvRow) = SeismicEvent(r._1, r._2, r._3, r._4, r._5)
  private def round(x: Double, digits: Int) = BigDecimal(x).setScale(digits, BigDecimal.RoundingMode.HALF_UP).toDouble

  def createEvent(magnitude: Double, lat: Double, lng: Double, at: Instant): IO[SeismicEvent] =
    sql"INSERT INTO seismic_events (magnitude, epicenter, occurred_at) VALUES ($magnitude, ${pt(lat, lng)}, $at) RETURNING $eventCols"
      .query[EvRow].unique.transact(xa).map(event)

  def findEvent(id: Long): IO[Option[SeismicEvent]] =
    (fr"SELECT" ++ eventCols ++ fr"FROM seismic_events WHERE id = $id").query[EvRow].option.transact(xa).map(_.map(event))

  def majorEvents(minMagnitude: Double, limit: Int): IO[List[SeismicEvent]] =
    (fr"SELECT" ++ eventCols ++ fr"FROM seismic_events WHERE magnitude >= $minMagnitude ORDER BY magnitude DESC LIMIT $limit")
      .query[EvRow].to[List].transact(xa).map(_.map(event))

  def usersWithin(lat: Double, lng: Double, meters: Double): IO[List[Long]] =
    sql"SELECT id FROM users WHERE ST_DWithin(location, ${pt(lat, lng)}, $meters)".query[Long].to[List].transact(xa)

  def addPetReport(animal: String, lat: Double, lng: Double): IO[Unit] =
    sql"INSERT INTO pet_reports (animal, location, observed_at) VALUES ($animal, ${pt(lat, lng)}, now())".update.run.transact(xa).void

  def petCells(minReports: Int): IO[List[PetCell]] =
    sql"""SELECT ST_Y(c), ST_X(c), COUNT(*)
          FROM (SELECT ST_SnapToGrid(location::geometry, 0.5) AS c FROM pet_reports WHERE observed_at >= now() - interval '24 hours') t
          GROUP BY c HAVING COUNT(*) >= $minReports""".query[(Double, Double, Long)].to[List].transact(xa)
      .map(_.map { case (lat, lng, n) => PetCell(lat, lng, n) })

  def addSignal(level: Double, lat: Double, lng: Double): IO[Unit] =
    sql"INSERT INTO shadow_signals (level, location, recorded_at) VALUES ($level, ${pt(lat, lng)}, now())".update.run.transact(xa).void

  def signalCells(minDevices: Int): IO[List[ShadowCell]] =
    sql"""SELECT ST_Y(c), ST_X(c), COUNT(*), AVG(level)
          FROM (SELECT ST_SnapToGrid(location::geometry, 0.1) AS c, level FROM shadow_signals WHERE recorded_at >= now() - interval '60 seconds') t
          GROUP BY c HAVING COUNT(*) >= $minDevices""".query[(Double, Double, Long, Double)].to[List].transact(xa)
      .map(_.map { case (lat, lng, n, level) => ShadowCell(lat, lng, n, round(level, 2)) })

  def addFelt(eventId: Long, intensity: Int, building: Option[String], lat: Double, lng: Double, feltAt: Instant, media: Option[(String, String)]): IO[Long] =
    sql"""INSERT INTO felt_reports (seismic_event_id, intensity, building_type, location, felt_at, media_file, media_type)
          VALUES ($eventId, $intensity, $building, ${pt(lat, lng)}, $feltAt, ${media.map(_._1)}, ${media.map(_._2)}) RETURNING id"""
      .query[Long].unique.transact(xa)

  def feltForEvent(eventId: Long): IO[List[FeltOut]] =
    sql"""SELECT f.id, f.intensity, ST_Distance(f.location, e.epicenter) / 1000.0, f.media_file, f.media_type
          FROM felt_reports f JOIN seismic_events e ON e.id = f.seismic_event_id
          WHERE f.seismic_event_id = $eventId ORDER BY f.felt_at""".query[(Long, Int, Double, Option[String], Option[String])].to[List].transact(xa)
      .map(_.map { case (id, i, km, file, tpe) => FeltOut(id, i, round(km, 1), file.map(n => s"/api/v1/media/$n"), tpe) })

  def replayFelt(eventId: Long): IO[List[ReplayFelt]] =
    sql"""SELECT ST_Y(f.location::geometry), ST_X(f.location::geometry), f.intensity,
                 GREATEST(0, EXTRACT(EPOCH FROM (f.felt_at - e.occurred_at)))::bigint
          FROM felt_reports f JOIN seismic_events e ON e.id = f.seismic_event_id
          WHERE f.seismic_event_id = $eventId ORDER BY f.felt_at""".query[(Double, Double, Int, Long)].to[List].transact(xa)
      .map(_.map { case (lat, lng, i, off) => ReplayFelt(lat, lng, i, off) })

  def resilienceRows: IO[List[ResilienceScore.Row]] =
    sql"""SELECT ST_Y(c), ST_X(c), building_type, intensity, magnitude, dist FROM (
            SELECT ST_SnapToGrid(f.location::geometry, 0.05) AS c, f.building_type, f.intensity, e.magnitude::float8 AS magnitude,
                   ST_Distance(f.location, e.epicenter) / 1000.0 AS dist
            FROM felt_reports f JOIN seismic_events e ON e.id = f.seismic_event_id WHERE f.building_type IS NOT NULL) t"""
      .query[(Double, Double, String, Int, Double, Double)].to[List].transact(xa)
      .map(_.map { case (lat, lng, b, i, m, d) => ResilienceScore.Row(lat, lng, b, i, m, d) })
