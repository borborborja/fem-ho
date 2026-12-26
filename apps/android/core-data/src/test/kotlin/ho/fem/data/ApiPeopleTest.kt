package ho.fem.data

import ho.fem.model.Person
import ho.fem.model.Scope
import ho.fem.model.ScopeKind
import ho.fem.network.FemhoApi
import ho.fem.network.InMemoryTokenStore
import kotlinx.coroutines.runBlocking
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import java.util.concurrent.ConcurrentLinkedQueue
import kotlin.test.Test
import kotlin.test.assertEquals

class ApiPeopleTest {
    private val paths = ConcurrentLinkedQueue<String>()
    private val scopes = listOf(
        Scope("home", "Home", ScopeKind.INDIVIDUAL, "--plou-blue", position = "a", ownerId = "me"),
        Scope("team", "Team", ScopeKind.COLLECTIVE, "--plou-blue", position = "b", ownerId = "me"),
        Scope("other", "Other", ScopeKind.COLLECTIVE, "--plou-blue", position = "c", ownerId = "ada"),
        Scope("left", "Left", ScopeKind.COLLECTIVE, "--plou-blue", position = "d", ownerId = "ada"),
    )

    private fun api(role: String) = FemhoApi(
        "https://femho.example/",
        InMemoryTokenStore(),
        OkHttpClient.Builder().addInterceptor { chain ->
            val request = chain.request()
            val path = request.url.encodedPath.removePrefix("/api/v1/")
            paths.add(path)
            val (code, body) = when (path) {
                "auth/me" -> 200 to """{"id":"me","name":"Nora","role":"$role"}"""
                "admin/users" -> 200 to """[{"id":"me","name":"Nora"},{"id":"other","name":"Marc"}]"""
                "scopes/team/members" -> 200 to
                    """[{"user_id":"me","name":"Nora"},{"user_id":"ada","name":"Ada"},{"user_id":null,"name":"Calendar"}]"""
                "scopes/other/members" -> 200 to """[{"user_id":"ada","name":"Ada"}]"""
                "scopes/left/members" -> 403 to """{"detail":"Forbidden"}"""
                else -> error("Unexpected request")
            }
            Response.Builder().request(request).protocol(Protocol.HTTP_1_1)
                .code(code).message("OK").body(body.toResponseBody()).build()
        }.build(),
    )

    @Test
    fun membersUseOnlyCollectiveScopesAndNeverListCalendarsAsPeople() = runBlocking {
        assertEquals(listOf(Person("me", "Nora"), Person("ada", "Ada")), api("member").people(scopes))
        assertEquals(
            setOf("auth/me", "scopes/team/members", "scopes/other/members", "scopes/left/members"),
            paths.toSet(),
        )
    }

    @Test
    fun adminsRetainTheFullDirectory() = runBlocking {
        assertEquals(listOf(Person("me", "Nora"), Person("other", "Marc")), api("admin").people(scopes))
        assertEquals(listOf("auth/me", "admin/users"), paths.toList())
    }
}
