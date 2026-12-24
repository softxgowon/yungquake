package yungquake

class ResilienceScoreSuite extends munit.FunSuite:
  private def rows(building: String, intensity: Int, count: Int = 5) =
    List.fill(count)(ResilienceScore.Row(59.4, 24.7, building, intensity, 6.0, 10.0))

  test("устойчивый тип дома получает больший индекс") {
    val scores = ResilienceScore(rows("stalin", 1) ++ rows("apartment_complex", 5)).map(c => c.building_type -> c.score).toMap
    assert(scores("stalin") > scores("apartment_complex"))
  }

  test("группы меньше порога отбрасываются") {
    assertEquals(ResilienceScore(rows("stalin", 3, count = 4)), Nil)
  }

  test("индекс остается в диапазоне 0..100") {
    assert(ResilienceScore(rows("stalin", 5)).forall(c => c.score >= 0 && c.score <= 100))
  }

  test("радиус ощутимости растет с магнитудой") {
    val small = SeismicEvent(1, 4.0, 0, 0, java.time.Instant.EPOCH)
    assertEqualsDouble(small.radiusKm, 100.0, 1e-9)
    assert(small.copy(magnitude = 6.0).radiusKm > small.radiusKm)
  }
