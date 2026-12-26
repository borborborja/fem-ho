package ho.fem.model

/**
 * La tria és per àmbit (P7). Només es pot deduir el projecte d'una tasca nova
 * quan l'àmbit en té exactament un de seleccionat i encara existeix.
 */
class ProjectSelection(projects: List<Project>, selected: List<String>) {
    private val byScope = buildMap<String, MutableSet<String>> {
        val active = selected.toSet()
        projects.filter { it.id in active }.forEach { project ->
            getOrPut(project.scopeId) { mutableSetOf() }.add(project.id)
        }
    }

    fun visible(scopeId: String, projectId: String?): Boolean {
        val ids = byScope[scopeId] ?: return true
        return projectId != null && projectId in ids
    }

    fun defaultFor(scopeId: String): String? = byScope[scopeId]?.singleOrNull()
}
