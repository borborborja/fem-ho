package ho.fem.data

import ho.fem.network.FemhoApi
import ho.fem.network.InMemoryTokenStore
import kotlinx.coroutines.runBlocking
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import kotlin.test.Test
import kotlin.test.assertEquals

class ApiShareTest {
    private val share = """{"id":"s1","task_id":"t1","permission":"comment","view_count":3,"max_views":5}"""

    private fun api() = FemhoApi(
        "https://femho.example/",
        InMemoryTokenStore(),
        OkHttpClient.Builder().addInterceptor { chain ->
            val request = chain.request()
            val (code, body) = when (request.method to request.url.encodedPath) {
                "GET" to "/api/v1/tasks/t1/comments" -> 200 to
                    """[{"id":"c1","task_id":"t1","author_id":null,"guest_name":"Extern · Joana","body":"A punt","created_at":"2026-03-13T10:00:00Z"}]"""
                "GET" to "/api/v1/shares" -> 200 to """{"data":[$share]}"""
                "GET" to "/api/v1/shares/s1/accesses" -> 200 to """{"data":[{"id":"a1","label":"Aina"}]}"""
                "POST" to "/api/v1/shares" -> 201 to """{"url":"/s/example","share":$share}"""
                "DELETE" to "/api/v1/shares/s1" -> 204 to ""
                else -> error("Unexpected request")
            }
            Response.Builder().request(request).protocol(Protocol.HTTP_1_1)
                .code(code).message("OK").body(body.toResponseBody()).build()
        }.build(),
    )

    @Test
    fun guestCommentLabelSurvivesLocalStorage() = runBlocking {
        val comment = api().taskComments("t1").single()
        assertEquals("Extern · Joana", comment.toEntity().toDomain().authorName)
    }

    @Test
    fun listsShowTheServerVisitCount() = runBlocking {
        assertEquals(3, api().shares().single().views)
    }

    @Test
    fun accessesHaveTheirOwnEnvelope() = runBlocking {
        assertEquals("Aina", api().shareAccesses("s1").single().label)
    }

    @Test
    fun copiedLinkIsAbsoluteEvenWithoutConfiguredServerOrigin() = runBlocking {
        val api = api()
        val link = api.createShare(taskId = "t1", permission = "view")
        assertEquals("https://femho.example/s/example", link.url)
        assertEquals("s1", link.share?.id)
        api.revokeShare("s1")
    }
}
