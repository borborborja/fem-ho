package ho.fem.model

import java.io.File
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull

class ProjectSelectionTest {
    @Serializable
    private data class Fixture(
        val name: String,
        val selected: List<String>,
        val scope: String,
        val project: String?,
        val visible: Boolean,
        val defaultId: String?,
    )

    @Test
    fun projectFiltersMatchWeb() {
        val projects = listOf("a1", "a2", "b1").map { Project(it, it.take(1), it, it) }
        val fixtures = generateSequence(File(".").canonicalFile) { it.parentFile }
            .map { File(it, "packages/contracts/fixtures/project-filter.json") }
            .firstOrNull { it.isFile }
        assertNotNull(fixtures)
        for (case in Json.decodeFromString<List<Fixture>>(fixtures.readText())) {
            val filter = ProjectSelection(projects, case.selected)
            assertEquals(case.visible, filter.visible(case.scope, case.project), case.name)
            assertEquals(case.defaultId, filter.defaultFor(case.scope), case.name)
        }
    }
}
