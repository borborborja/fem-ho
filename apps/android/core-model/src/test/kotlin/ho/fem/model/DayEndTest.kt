package ho.fem.model

import java.io.File
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull

class DayEndTest {
    @Serializable
    private data class Fixture(val zone: String, val day: String, val instant: String)

    @Test
    fun inclusiveEndMatchesWebAcrossCalendarAndClockChanges() {
        val fixtures = generateSequence(File(".").canonicalFile) { it.parentFile }
            .map { File(it, "packages/contracts/fixtures/day-end.json") }
            .firstOrNull { it.isFile }
        assertNotNull(fixtures)
        for (case in Json.decodeFromString<List<Fixture>>(fixtures.readText())) {
            val zone = ZoneId.of(case.zone)
            val day = LocalDate.parse(case.day)
            val end = CalendarDate.lastInstantOfDay(day, zone)
            assertEquals(case.instant, end.toString())
            assertEquals(day, CalendarDate.event(case.instant, false, zone)?.day)
            assertEquals(day.plusDays(1), end.plusMillis(1).atZone(zone).toLocalDate())
        }
    }
}
