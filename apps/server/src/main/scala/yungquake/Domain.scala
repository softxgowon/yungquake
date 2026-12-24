package yungquake

import io.circe.Codec
import java.time.Instant

val Animals = Set("dog", "cat", "bird", "horse", "rodent", "fish")
val Buildings = Set("apartment_complex", "stalin", "private_house")

final case class SeismicEvent(id: Long, magnitude: Double, lat: Double, lng: Double, occurredAt: Instant):
  def radiusKm: Double = math.pow(10, magnitude / 2)

final case class QuakePayload(`type`: String, id: String, mag: Double, lat: Double, lng: Double, at: Long) derives Codec.AsObject
final case class Envelope(stream: String, payload: QuakePayload)
final case class PetCell(lat: Double, lng: Double, total: Long) derives Codec.AsObject
final case class ShadowCell(lat: Double, lng: Double, devices: Long, level: Double) derives Codec.AsObject
final case class EventBrief(id: Long, mag: Double, lat: Double, lng: Double, occurred_at: String) derives Codec.AsObject
final case class ReplayFelt(lat: Double, lng: Double, intensity: Int, offset_s: Long) derives Codec.AsObject
final case class Replay(event: EventBrief, felt: List[ReplayFelt]) derives Codec.AsObject
final case class FeltOut(id: Long, intensity: Int, distance_km: Double, media_url: Option[String], media_type: Option[String]) derives Codec.AsObject
final case class ResilienceCell(lat: Double, lng: Double, building_type: String, samples: Int, score: Int) derives Codec.AsObject
final case class NewPetReport(animal: String, lat: Double, lng: Double) derives Codec.AsObject
final case class NewEvent(magnitude: Double, lat: Double, lng: Double) derives Codec.AsObject
final case class NewSignal(level: Double, lat: Double, lng: Double) derives Codec.AsObject

object ResilienceScore:
  val MinSamples = 5
  final case class Row(lat: Double, lng: Double, buildingType: String, intensity: Int, magnitude: Double, distanceKm: Double)

  def expectedIntensity(magnitude: Double, km: Double): Double = (magnitude / 2.0 - 1.2 * math.log10(km + 1)).max(1.0).min(5.0)

  def apply(rows: List[Row]): List[ResilienceCell] =
    rows.groupBy(r => (r.lat, r.lng, r.buildingType)).toList.collect {
      case ((lat, lng, building), group) if group.size >= MinSamples =>
        val residual = group.map(r => r.intensity - expectedIntensity(r.magnitude, r.distanceKm)).sum / group.size
        ResilienceCell(lat, lng, building, group.size, (50 - residual * 12.5).max(0).min(100).round.toInt)
    }
