package ho.fem.app

import android.app.LocaleManager
import android.app.NotificationManager
import android.content.Context
import android.net.ConnectivityManager
import android.os.ParcelFileDescriptor
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isDisplayed
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isEnabled
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isOn
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextReplacement
import androidx.lifecycle.Lifecycle
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import ho.fem.model.ActivityNotificationKind
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.StandardTestDispatcher
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@OptIn(ExperimentalTestApi::class)
@RunWith(AndroidJUnit4::class)
class AndroidDailyFlowTest {
    // El despatxador immediat pot reprendre la recomposició al fil de xarxa i
    // intentar destruir el diàleg fora del fil principal quan arriba la resposta.
    @get:Rule
    val compose = createAndroidComposeRule<MainActivity>(effectContext = StandardTestDispatcher())

    private val args = InstrumentationRegistry.getArguments()
    private val target = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun offlineEditsRecoverAndDailySurfacesShareTheAccount() {
        val server = args.getString("serverUrl")
        assumeTrue("Pass the isolated server fixture to run this test", server != null)
        val base = requireNotNull(server)
        val control = argument("controlUrl")
        val email = argument("email")
        val password = argument("password")
        val task = argument("taskId")
        val scope = argument("scopeId")
        val date = argument("today")
        val token = request(
            control, "/api/v1/auth/login", "POST",
            JSONObject().put("email", email).put("password", password),
            readTimeoutMillis = 15_000,
        ).getString("access_token")

        tag("server-input").performTextReplacement(base)
        tag("server-check").performClick()
        signIn(email, password, language = "en")
        compose.onAllNodes(
            hasAnyAncestor(hasTestTag("primary-view-tabs")) and hasClickAction(),
            useUnmergedTree = true,
        ).assertCountEquals(2)
        verifyCompletedTasks(control, scope, token)
        verifyPomodoro(control, scope, token)
        tag("board-task-$task").performClick()
        val formatter = DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM)
            .withLocale(target.resources.configuration.locales[0])
        val dayLabel = LocalDate.parse(date).format(formatter)
        tag("task-deadline")
        compose.onNodeWithTag("task-deadline").assertTextContains(dayLabel, substring = true)
        compose.onNodeWithTag("task-due-date").assertTextContains(dayLabel, substring = true)
        tag("task-project").performClick()
        tag("task-project-${argument("secondProjectId")}").performClick()
        compose.onNodeWithTag("task-project").assertTextContains("Personal project B", substring = true)
        tag("task-deadline-clear").performClick()
        tag("task-close").performClick()
        tag("task-discard-draft").performClick()
        tag("open-search").performClick()
        tag("search-input").performTextReplacement("Android fixture")
        tag("search-result-$task")
        tag("search-input").performTextReplacement("NoSuchFixtureHere")
        tag("search-empty")
        compose.onAllNodes(hasTestTag("search-result-$task"), useUnmergedTree = true).assertCountEquals(0)
        tag("search-input").performTextReplacement("Android fixture")
        tag("search-result-$task").performClick()
        tag("task-project")
        compose.onNodeWithTag("task-project").assertTextContains("Personal project A", substring = true)
        compose.onNodeWithTag("task-deadline").assertTextContains(dayLabel, substring = true)
        val revokedLink = verifyTaskSharing(control, token, task)
        verifyChecklistSharing(control, token)
        val checklistId = argument("checklistId")
        tag("task-pin-$checklistId").performScrollTo().performClick()
        waitForText("Unpin")
        tag("task-close").performClick()
        tag("search-clear").performClick()
        tag("search-input").assertTextContains("")
        compose.onAllNodes(hasTestTag("search-result-$task"), useUnmergedTree = true).assertCountEquals(0)
        tag("search-back").performClick()
        verifyPinnedChecklist(checklistId)
        verifyProjectFilter(task, scope, control, token)
        verifyOfflineSessionRestore(base, task)

        tag("view-calendar").performClick()
        tag("calendar-date-$date").performClick()
        tag("calendar-mode-day").performClick()
        waitForText("Android fixture task")
        waitForText("Team calendar fixture task")
        tag("scope-chip-$scope").performClick()
        compose.waitUntil(15_000) {
            compose.onAllNodesWithText("Team calendar fixture task").fetchSemanticsNodes().isEmpty()
        }
        tag("calendar-next").performClick()
        tag("calendar-today").performClick()
        tag("view-board").performClick()

        try {
            setOffline(true)
            tag("board-task-$task").performClick()
            tag("task-title").performTextReplacement("Offline title")
            compose.activityRule.scenario.recreate()
            tag("task-title").assertTextContains("Offline title")
            tag("task-save").performClick()
            tag("pending-count")
            waitForText("Offline title")

            val inbox = hasAnyAncestor(hasTestTag("quick-add-inbox"))
            val capture = compose.onNode(hasTestTag("quick-add") and inbox, useUnmergedTree = true)
            capture.performTextReplacement("Independent offline task")
            compose.onNode(hasTestTag("quick-add-submit") and inbox, useUnmergedTree = true)
                .performClick()
            tag("quick-add-types")
            capture.assertTextContains("Independent offline task")
            compose.onNode(hasAnyAncestor(hasTestTag("quick-add-types")) and hasText("Site visit")).performClick()
            compose.waitUntil(15_000) {
                capture.fetchSemanticsNode().config[SemanticsProperties.EditableText].text.isEmpty()
            }
            val inboxList = tag("board-list-inbox")
            // Room pot haver desat la tasca abans que el tauler rebi la llista nova.
            compose.waitUntil(25_000) {
                try {
                    inboxList.performScrollToNode(hasText("Independent offline task"))
                    true
                } catch (_: AssertionError) {
                    false
                }
            }

            // El canal de prova per adb segueix disponible en mode avió. La segona sessió
            // canvia el camp amb la versió antiga ja desada a la cua del dispositiu.
            request(
                control, "/api/v1/tasks/$task", "PATCH",
                JSONObject().put("title", "Remote title"), token,
            )
        } finally {
            setOffline(false)
        }

        // WorkManager pot reintentar amb 30 s d'espera mentre es recupera la connexió.
        tag("sync-issues", timeoutMillis = 65_000).performClick()
        tag("sync-keep-server").performClick()
        tag("board-list-inbox").performScrollToIndex(0)
        waitForText("Remote title")
        waitForServer(base, scope, token)
        recoverRejectedCreation(control, scope, token)

        tag("open-settings").performClick()
        verifyProjectManagement(scope)
        tag("settings-tab-shares").performScrollTo().performClick()
        tag("share-$revokedLink").performScrollTo()
        compose.onAllNodes(hasTestTag("share-revoke-$revokedLink"), useUnmergedTree = true).assertCountEquals(0)
        tag("settings-tab-mcp").performScrollTo().performClick()
        tag("mcp-channel-mcp", enabled = true).performScrollTo().performClick()
        val oauthGrantId = argument("oauthGrantId")
        val restrictGrant = tag("mcp-edit-$oauthGrantId", enabled = true)
        tag("mcp-channel-mcp").assertIsOn()
        restrictGrant.performScrollTo().performClick()
        tag("mcp-choose-operation-tasks:move").performScrollTo().performClick()
        tag("mcp-save-token").performScrollTo().performClick()
        compose.waitUntil(15_000) {
            grants(base, token).any {
                it.getString("id") == oauthGrantId &&
                    it.getJSONArray("capabilities").length() == 1 &&
                    it.getJSONArray("capabilities").getString(0) == "tasks:read"
            }
        }
        tag("mcp-new-token", enabled = true).performScrollTo().performClick()
        tag("mcp-token-name").performScrollTo().performTextReplacement("Android smoke token")
        tag("mcp-choose-scope-$scope").performScrollTo().performClick()
        tag("mcp-save-token").performScrollTo().performClick()
        tag("mcp-created-token")
        val created = grants(base, token).single { it.getString("name") == "Android smoke token" }
        val tokenId = created.getString("id")
        tag("mcp-revoke-$tokenId", enabled = true).performScrollTo().performClick()
        tag("mcp-confirm-revoke").performClick()
        compose.waitUntil(15_000) {
            grants(base, token).any {
                it.getString("id") == tokenId && !it.isNull("revoked_at")
            }
        }

        verifyActivityNotifications(control, scope, token)
        verifyProfile(password)
        tag("settings-tab-general").performScrollTo().performClick()
        tag("settings-logout").performScrollTo().performClick()
        signIn(argument("otherEmail"), password, language = "es")
        waitForText("Secondary account fixture")
        compose.onNodeWithTag("board-task-$task").assertDoesNotExist()
        compose.onNodeWithTag("open-pomodoro").assertDoesNotExist()
        compose.activityRule.scenario.onActivity { activity ->
            val launchIntent = activity.intent
            InstrumentationRegistry.getInstrumentation().callActivityOnNewIntent(
                activity, Route.intentTo(quickAdd = true),
            )
            // ActivityScenario fa servir l'intent inicial per detectar la destrucció.
            activity.intent = launchIntent
        }
        val focusedInbox = hasTestTag("quick-add") and hasAnyAncestor(hasTestTag("quick-add-inbox")) and isFocused()
        compose.waitUntil(15_000) {
            compose.onAllNodes(focusedInbox, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
        }
    }

    private fun verifyCompletedTasks(base: String, scope: String, token: String) {
        val current = "board-task-${argument("doneTodayId")}"
        val previous = "board-task-${argument("doneYesterdayId")}"
        val doneTab = "board-column-done"
        val clear = "board-done-clear"
        val showAll = "board-done-show-all"
        val settingsPath = "/api/v1/auth/settings"

        tag(doneTab).performClick()
        waitForDoneCount(12)
        tag(current)
        compose.onNodeWithTag(previous).assertDoesNotExist()

        tag("board-done-calendar").performClick()
        val yesterday = argument("yesterday")
        val today = LocalDate.parse(argument("today"))
        val tomorrow = today.plusDays(1)
        tag("board-done-calendar-next").assertIsNotEnabled()
        if (tomorrow.month == today.month) tag("calendar-date-$tomorrow").assertIsNotEnabled()
        if (LocalDate.parse(yesterday).month != today.month) {
            tag("board-done-calendar-previous").performClick()
        }
        tag("calendar-date-$yesterday").performClick()
        waitForDoneCount(50)
        tag(previous)
        compose.onNodeWithTag(current).assertDoesNotExist()
        compose.onNodeWithTag(clear).assertDoesNotExist()
        compose.onNodeWithTag(showAll).assertDoesNotExist()
        tag("board-done-back-today").performClick()
        waitForDoneCount(12)

        tag(clear, enabled = true).performClick()
        waitForDoneCount(0)
        tag(showAll, enabled = true)
        val cutoff = request(base, settingsPath, token = token).getJSONObject("settings")
        check(!cutoff.isNull("done_cleared_at"))

        val completed = try {
            setOffline(true)
            compose.activityRule.scenario.onActivity { it.viewModelStore.clear() }
            compose.activityRule.scenario.recreate()
            tag(doneTab).performClick()
            waitForDoneCount(0)
            tag(showAll)
            request(
                base, "/api/v1/tasks", "POST",
                JSONObject().put("scope_id", scope).put("task_type_id", argument("requiredTypeId"))
                    .put("title", "Completed after clear").put("status", "done"), token,
            )
        } finally {
            setOffline(false)
        }
        waitForDoneCount(1, timeoutMillis = 65_000)
        tag("board-task-${completed.getString("id")}")
        compose.onNodeWithTag(current).assertDoesNotExist()

        tag(showAll, enabled = true).performClick()
        waitForDoneCount(13)
        val restored = request(base, settingsPath, token = token).getJSONObject("settings")
        check(restored.has("done_cleared_at") && restored.isNull("done_cleared_at"))

        compose.activityRule.scenario.moveToState(Lifecycle.State.CREATED)
        request(
            base, settingsPath, "PATCH",
            JSONObject().put("done_cleared_at", completed.getString("completed_at")), token,
        )
        compose.activityRule.scenario.moveToState(Lifecycle.State.RESUMED)
        waitForDoneCount(0)
        tag(showAll, enabled = true).performClick()
        waitForDoneCount(13)
        tag("board-column-inbox").performClick()
    }

    private fun waitForDoneCount(count: Int, timeoutMillis: Long = 25_000) {
        val countInTab = hasText(count.toString()) and hasAnyAncestor(hasTestTag("board-column-done"))
        compose.waitUntil(timeoutMillis) {
            compose.onAllNodes(countInTab, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
        }
    }

    private fun verifyPomodoro(base: String, scope: String, token: String) {
        compose.onNodeWithTag("open-pomodoro").assertDoesNotExist()
        val ids = listOf("First focus task", "Second focus task").map { title ->
            request(base, "/api/v1/tasks", "POST", JSONObject().put("scope_id", scope).put("title", title)
                .put("task_type_id", argument("requiredTypeId")).put("status", "todo"), token).getString("id")
        }
        val container = (target.applicationContext as FemhoApplication).container
        Notifications.requestSync(target, requireNotNull(container.account()))
        tag("board-column-todo").performClick()
        ids.forEach { tag("board-task-$it", timeoutMillis = 65_000) }
        tag("open-settings").performClick()
        tag("settings-pomodoro").performScrollTo().assertIsOff()

        try {
            setOffline(true)
            tag("settings-pomodoro").performClick()
            waitForProjectSelection("settings-pomodoro")
            tag("settings-back").performClick()
            tag("open-pomodoro").performClick()
            tag("pomodoro-countdown").assertTextContains("25:00")
            tag("pomodoro-tomato")

            for (id in ids) {
                tag("pomodoro-add-task").performScrollTo().performClick()
                tag("pomodoro-pick-$id").performClick()
                tag("pomodoro-queue-$id")
            }
            tag("pomodoro-up-${ids[1]}").performScrollTo().performClick()
            tag("pomodoro-select-${ids[1]}").performScrollTo().performClick()
            tag("pomodoro-primary").performScrollTo().performClick()
            waitForPomodoroPrimary("Pause")

            compose.activityRule.scenario.onActivity { it.viewModelStore.clear() }
            compose.activityRule.scenario.recreate()
            waitForPomodoroPrimary("Pause")
            tag("pomodoro-primary").performScrollTo().performClick()
            waitForPomodoroPrimary("Resume")
            compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }
            tag("board-column-doing").performClick()
            tag("board-task-${ids[1]}")
            check(request(base, "/api/v1/tasks/${ids[1]}", token = token).getString("status") == "todo")
            tag("open-pomodoro").performClick()
            waitForPomodoroPrimary("Resume")
        } finally {
            setOffline(false)
        }

        compose.waitUntil(65_000) {
            runCatching {
                val state = request(base, "/api/v1/pomodoro", token = token)
                val queue = state.getJSONArray("queue")
                state.getJSONObject("settings").getBoolean("enabled") && queue.getString(0) == ids[1] &&
                    queue.getString(1) == ids[0] && state.getJSONObject("timer").getString("status") == "paused" &&
                    request(base, "/api/v1/tasks/${ids[1]}", token = token).getString("status") == "doing"
            }.getOrDefault(false)
        }

        tag("pomodoro-settings").performScrollTo().performClick()
        tag("pomodoro-mode-serious").performScrollTo().performClick()
        tag("pomodoro-settings-save").performClick()
        compose.waitUntil(15_000) {
            compose.onAllNodes(hasTestTag("pomodoro-tomato"), useUnmergedTree = true).fetchSemanticsNodes().isEmpty()
        }
        tag("pomodoro-stop").performScrollTo().performClick()
        waitForPomodoroPrimary("Start")
        compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }
        tag("board-column-inbox").performClick()
    }

    private fun waitForPomodoroPrimary(label: String) = compose.waitUntil(15_000) {
        compose.onAllNodes(hasTestTag("pomodoro-primary") and hasText(label)).fetchSemanticsNodes().isNotEmpty()
    }

    private fun verifyActivityNotifications(base: String, scope: String, sessionToken: String) {
        val manager = target.getSystemService(NotificationManager::class.java)
        val container = (target.applicationContext as FemhoApplication).container
        val account = requireNotNull(container.account())
        val deviceId = ActivityNotifications.deviceId(target, account)
        val api = container.api(account)
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        ParcelFileDescriptor.AutoCloseInputStream(
            automation.executeShellCommand("pm grant ${target.packageName} android.permission.POST_NOTIFICATIONS"),
        ).use { it.readBytes() }

        tag("settings-tab-notifications").performScrollTo().performClick()
        val inboxToggle = "notifications-$scope-inbox_entry"
        val createdToggle = "notifications-$scope-task_created"
        tag(inboxToggle).performScrollTo().assertIsOff()
        tag("notifications-device-toggle", enabled = true).performScrollTo().performClick()
        tag(createdToggle, enabled = true).performScrollTo().performClick()
        tag(createdToggle, enabled = true).assertIsOn()
        tag(inboxToggle).assertIsOff()
        assertEquals(
            ActivityNotificationKind.entries.map(ActivityNotifications::channel).toSet(),
            manager.notificationChannels.map { it.id }.filter { it.startsWith("external_") }.toSet(),
        )

        request(base, "/api/v1/external-access", "PATCH", JSONObject().put("api_enabled", true), sessionToken)
        val pat = request(base, "/api/v1/tokens", "POST", JSONObject()
            .put("name", "Notification smoke client")
            .put("capabilities", org.json.JSONArray(listOf("tasks:create")))
            .put("channels", org.json.JSONArray(listOf("api")))
            .put("scope_ids", org.json.JSONArray(listOf(scope))), sessionToken).getString("token")
        fun create(status: String, title: String) = request(base, "/api/v1/tasks", "POST", JSONObject()
            .put("scope_id", scope).put("task_type_id", argument("requiredTypeId"))
            .put("status", status).put("title", title), pat).getString("id")

        val expected = create("todo", "Task from external API")
        create("inbox", "Inbox alerts are off")
        val item = runBlocking { api.pendingActivityNotifications(deviceId).single() }
        assertEquals(expected, item.taskId)
        runBlocking { ActivityNotifications.sync(container, account) }
        compose.waitUntil(5_000) { manager.activeNotifications.any { it.tag == item.id } }
        val notification = manager.activeNotifications.single { it.tag == item.id }
        assertEquals(ActivityNotifications.channel(ActivityNotificationKind.TASK_CREATED), notification.notification.channelId)
        assertEquals(0, notification.notification.actions?.size ?: 0)
        assertEquals(emptyList<Any>(), runBlocking { api.pendingActivityNotifications(deviceId) })

        var launchIntent: android.content.Intent? = null
        compose.activityRule.scenario.onActivity { launchIntent = it.intent }
        try {
            notification.notification.contentIntent.send()
            tag("task-title").assertTextContains("Task from external API")
        } finally {
            // La notificació empra un URI propi i ActivityScenario encara espera el del llançador.
            compose.activityRule.scenario.onActivity { it.intent = launchIntent }
        }
        manager.cancel(notification.tag, notification.id)
        // Android pot retornar de cancel() abans que la notificació desaparegui.
        // Primer comprovem la retirada i després que repetir l'avís no el torni a publicar.
        compose.waitUntil(5_000) { manager.activeNotifications.none { it.tag == item.id } }
        check(ActivityNotifications.display(container, account, item))
        assertEquals(0, manager.activeNotifications.count { it.tag == item.id })
        tag("task-close").performClick()
        tag("open-settings").performClick()
    }

    private fun signIn(email: String, password: String, language: String) {
        tag("login-email").performTextReplacement(email)
        tag("login-password").performTextReplacement(password)
        tag("login-submit").performScrollTo().performClick()
        awaitLocale(language)
        tag("board-column-inbox")
    }

    private fun verifyOfflineSessionRestore(base: String, task: String) {
        val settings = (target.applicationContext as FemhoApplication).container.settings
        runBlocking { settings.setServerUrl("https://other-instance.invalid") }
        try {
            setOffline(true)
            // Una recreació normal conserva el ViewModel. El buidem per tornar a llegir la sessió.
            compose.activityRule.scenario.onActivity { it.viewModelStore.clear() }
            compose.activityRule.scenario.recreate()
            tag("board-task-$task")
            assertEquals(base, runBlocking { settings.serverUrl.first() })
        } finally {
            setOffline(false)
        }
    }

    private fun verifyCalendarEvent(control: String, scope: String, token: String) {
        val title = "Calendar inspection"
        val appointment = hasAnyAncestor(hasTestTag("calendar-day")) and hasText(title)
        val convert = hasAnyAncestor(hasTestTag("inbox-rail")) and hasText("Make it a task")
        waitForText("Make it a task")
        compose.onNode(appointment).performScrollTo().performClick()
        waitForText("Inspection details")
        waitForText("Workshop")
        waitForText("Remove from inbox")
        tag("calendar-detail-inbox").performClick()
        compose.waitUntil(15_000) { compose.onAllNodes(convert).fetchSemanticsNodes().isEmpty() }
        compose.onNode(appointment).performScrollTo().performClick()
        waitForText("Add to inbox")
        tag("calendar-detail-inbox").performClick()
        waitForText("Make it a task")
        compose.onNode(convert).performScrollTo().performClick()
        tag("calendar-task-type-${argument("requiredTypeId")}").performClick()
        compose.waitUntil(15_000) { compose.onAllNodes(convert).fetchSemanticsNodes().isEmpty() }
        val tasks = request(control, "/api/v1/tasks?scope_id=$scope", token = token).getJSONArray("data")
        val created = (0 until tasks.length()).map(tasks::getJSONObject).single { it.getString("title") == title }
        assertEquals(argument("today"), created.getString("due_date"))
        assertEquals(argument("secondProjectId"), created.getString("project_id"))
        assertEquals(argument("requiredTypeId"), created.getString("task_type_id"))
    }

    private fun verifyTaskSharing(control: String, token: String, task: String): String {
        tag("task-share").performScrollTo().performClick()
        tag("task-share-permission-check").performScrollTo().performClick()
        tag("task-share-require-name").performScrollTo().performClick()
        tag("task-share-password").performScrollTo().performTextReplacement("curta")
        tag("task-share-create").assertIsNotEnabled()
        tag("task-share-password").performTextReplacement("prova-enllac")
        tag("task-share-maxviews").performScrollTo().performTextReplacement("0")
        tag("task-share-create").assertIsNotEnabled()
        tag("task-share-maxviews").performTextReplacement("3")
        tag("task-share-create", enabled = true).performClick()
        tag("task-share-url")
        tag("task-share-copy").performClick()
        tag("task-share-close").performClick()

        val links = request(control, "/api/v1/shares", token = token).getJSONArray("data")
        val created = (0 until links.length()).map { links.getJSONObject(it) }.single { it.optString("task_id") == task }
        assertEquals("Android fixture task", created.getString("target_title"))
        assertEquals("check", created.getString("permission"))
        assertEquals(true, created.getBoolean("require_name"))
        assertEquals(true, created.getBoolean("has_password"))
        assertEquals(3, created.getInt("max_views"))
        val id = created.getString("id")
        fun revoked() = !request(control, "/api/v1/shares/$id", token = token).isNull("revoked_at")
        tag("task-share-revoke-$id").performScrollTo().performClick()
        tag("share-revoke-cancel").performClick()
        assertEquals(false, revoked())
        tag("task-share-revoke-$id").performScrollTo().performClick()
        tag("share-revoke-confirm").performClick()
        compose.waitUntil(15_000) { revoked() }
        compose.waitUntil(15_000) {
            compose.onAllNodes(hasTestTag("task-share-revoke-$id"), useUnmergedTree = true).fetchSemanticsNodes().isEmpty()
        }
        return id
    }

    private fun verifyChecklistSharing(control: String, token: String) {
        val list = argument("checklistId")
        tag("task-share").performScrollTo().performClick()
        tag("task-share-permission-comment").performScrollTo().performClick()
        tag("task-share-target").performScrollTo().performClick()
        tag("task-share-checklist-$list").performClick()
        compose.onAllNodes(hasTestTag("task-share-permission-comment"), useUnmergedTree = true).assertCountEquals(0)
        tag("task-share-create", enabled = true).performClick()
        val link = tag("task-share-url").fetchSemanticsNode().config[SemanticsProperties.Text].single().text
        // Obrim la mateixa URL curta des de la connexió de control de l'emulador.
        val content = request(control, URL(link).path, "POST", JSONObject())
        assertEquals(false, content.has("task"))
        assertEquals("view", content.getString("permission"))
        assertEquals(list, content.getJSONArray("checklists").getJSONObject(0).getString("id"))
        tag("task-share-close").performClick()

        val links = request(control, "/api/v1/shares", token = token).getJSONArray("data")
        val created = (0 until links.length()).map { links.getJSONObject(it) }.single { it.optString("checklist_id") == list }
        assertEquals("Release", created.getString("target_title"))
        assertEquals(true, created.isNull("task_id"))
        val id = created.getString("id")
        tag("share-visits-$id").performScrollTo().performClick()
        tag("task-share-revoke-$id").performScrollTo().performClick()
        tag("share-revoke-confirm").performClick()
        compose.waitUntil(15_000) {
            compose.onAllNodes(hasTestTag("task-share-revoke-$id"), useUnmergedTree = true).fetchSemanticsNodes().isEmpty()
        }
    }

    private fun verifyPinnedChecklist(id: String) {
        tag("pinned-toggle").performClick()
        waitForText("Android fixture task · Release")
        waitForText("0 of 2 done")
        tag("pinned-$id").performClick()
        val list = tag("task-list-$id")
        val item = hasContentDescription("Check or uncheck “Check the workspace”")
        val toggle = compose.onNode(item, useUnmergedTree = true)
        val sheet = tag("task-detail")
        compose.waitUntil(15_000) {
            list.isDisplayed() && toggle.isDisplayed() &&
                list.fetchSemanticsNode().boundsInRoot.top < sheet.fetchSemanticsNode().boundsInRoot.center.y
        }
        compose.onNode(hasText("Publish the changelog"), useUnmergedTree = true).assertIsDisplayed()
        toggle.assertIsOff().performClick()
        compose.waitUntil(15_000) {
            compose.onAllNodes(item and isOn(), useUnmergedTree = true).fetchSemanticsNodes().size == 1
        }
        tag("task-close").performClick()
        tag("pinned-toggle").performClick()
        waitForText("1 of 2 done")
        tag("pinned-$id").performClick()
        tag("task-pin-$id").performScrollTo().performClick()
        waitForText("Pin")
        tag("task-close").performClick()
        compose.waitUntil(15_000) {
            compose.onAllNodes(hasTestTag("pinned-toggle"), useUnmergedTree = true).fetchSemanticsNodes().isEmpty()
        }
    }

    private fun verifyProfile(password: String) {
        val container = (target.applicationContext as FemhoApplication).container
        val account = requireNotNull(container.account())
        val api = container.api(account)
        val name = "Updated on Android"
        tag("settings-tab-profile").performScrollTo().performClick()
        compose.onAllNodes(hasTestTag("settings-tab-admin"), useUnmergedTree = true).assertCountEquals(0)
        tag("profile-name").performScrollTo().performTextReplacement("  $name  ")
        tag("profile-save", enabled = true).performScrollTo().performClick()
        waitForText("Name saved")
        tag("profile-save").assertIsNotEnabled()
        val me = runBlocking { api.profile() }
        assertEquals(name, me.name)
        assertEquals(name, runBlocking { container.repository(account).people.first().single { it.id == me.id }.name })
        tag("profile-gravatar", enabled = true).performScrollTo().performClick()
        tag("profile-gravatar", enabled = true).assertIsOff()
        assertEquals(false, runBlocking { api.settings().settings.gravatar })

        val current = tag("profile-current-password")
        val next = tag("profile-new-password")
        current.performScrollTo().performTextReplacement("incorrect")
        next.performScrollTo().performTextReplacement("short")
        waitForText("The password has to be at least 10 characters.")
        tag("profile-password-save").assertIsNotEnabled()
        for (field in listOf(current, next)) {
            check(SemanticsProperties.Password in field.fetchSemanticsNode().config)
        }
        next.performScrollTo().performTextReplacement("$password-new")
        tag("profile-password-save", enabled = true).performScrollTo().performClick()
        waitForText("The current password is not correct.")
        current.performScrollTo().performTextReplacement(password)
        tag("profile-password-save", enabled = true).performScrollTo().performClick()
        waitForText("Password changed. The other sessions were closed.")
        tag("profile-password-save").assertIsNotEnabled()
        assertEquals(name, runBlocking { api.profile().name })
    }

    private fun verifyProjectManagement(scope: String) {
        tag("settings-tab-scopes").performScrollTo().performClick()
        tag("manage-scope-$scope").performScrollTo().performClick()
        val name = "Created on Android"
        tag("scope-project-create-$scope").assertIsNotEnabled()
        tag("scope-project-name-$scope").performScrollTo().performTextReplacement("  $name  ")
        tag("scope-project-create-$scope", enabled = true).performScrollTo().performClick()
        waitForText(name)
        val project = compose.onNode(hasText(name), useUnmergedTree = true)
            .fetchSemanticsNode().config[SemanticsProperties.TestTag].removePrefix("scope-project-")
        tag("scope-project-create-$scope").assertIsNotEnabled()
        tag("scope-project-delete-$project").performScrollTo().performClick()
        waitForText("Delete “$name”? Its tasks will be kept without a project.")
        tag("scope-project-delete-cancel").performClick()
        tag("scope-project-delete-$project").performScrollTo().performClick()
        tag("scope-project-delete-confirm").performClick()
        compose.waitUntil(15_000) {
            compose.onAllNodesWithText(name).fetchSemanticsNodes().isEmpty()
        }
    }

    private fun verifyProjectFilter(task: String, personalScope: String, control: String, token: String) {
        val first = "project-${argument("firstProjectId")}"
        val second = "project-${argument("secondProjectId")}"
        val team = "project-${argument("teamProjectId")}"
        val allPersonal = "projects-all-$personalScope"
        val allTeam = "projects-all-${argument("teamScopeId")}"

        tag("projects-toggle").performClick()
        tag(allPersonal).performScrollTo().assertIsOn()
        tag(second).performScrollTo().performClick()
        waitForProjectSelection(second)
        dismissProjectMenu()
        waitForText("Projects (1)")
        compose.onNodeWithTag("board-task-$task").assertDoesNotExist()

        tag("view-calendar").performClick()
        tag("calendar-mode-day").performClick()
        tag("projects-toggle")
        waitForText("Team calendar fixture task")
        compose.onAllNodesWithText("Android fixture task").assertCountEquals(0)
        verifyCalendarEvent(control, personalScope, token)
        tag("calendar-mode-month").performClick()
        tag("view-board").performClick()

        tag("projects-toggle").performClick()
        tag(first).performScrollTo().performClick()
        tag(team).performScrollTo().performClick()
        waitForProjectSelection(first)
        waitForProjectSelection(second)
        waitForProjectSelection(team)
        dismissProjectMenu()
        waitForText("Projects (3)")
        tag("board-task-$task")

        tag("scope-chip-$personalScope").performClick()
        waitForText("Projects (2)")
        tag("scope-chip-$personalScope").performClick()
        waitForText("Projects (3)")
        compose.activityRule.scenario.recreate()
        waitForText("Projects (3)")

        tag("projects-toggle").performClick()
        tag(allPersonal).performScrollTo().performClick()
        waitForProjectSelection(allPersonal)
        waitForProjectSelection(team)
        tag(allTeam).performScrollTo().performClick()
        waitForProjectSelection(allTeam)
        dismissProjectMenu()
        waitForText("Projects")
    }

    private fun waitForProjectSelection(tag: String) = compose.waitUntil(15_000) {
        compose.onAllNodes(hasTestTag(tag) and isOn(), useUnmergedTree = true)
            .fetchSemanticsNodes().isNotEmpty()
    }

    private fun dismissProjectMenu() {
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand("input keyevent KEYCODE_BACK"))
            .use { it.readBytes() }
        compose.waitUntil(15_000) {
            compose.onAllNodes(hasTestTag("projects-menu"), useUnmergedTree = true)
                .fetchSemanticsNodes().isEmpty()
        }
    }

    private fun argument(key: String): String = requireNotNull(args.getString(key)) { key }

    private fun awaitLocale(language: String) {
        val manager = target.getSystemService(LocaleManager::class.java)
        compose.waitUntil(15_000) {
            if (manager.applicationLocales[0]?.toLanguageTag() != language) return@waitUntil false
            // El perfil pot canviar l'idioma abans que la nova Activity tingui finestra.
            var ready = false
            compose.activityRule.scenario.onActivity { activity ->
                ready = activity.resources.configuration.locales[0]?.toLanguageTag() == language &&
                    activity.hasWindowFocus()
            }
            ready
        }
    }

    private fun tag(
        name: String,
        enabled: Boolean = false,
        timeoutMillis: Long = 25_000,
    ): SemanticsNodeInteraction {
        val tagged = hasTestTag(name)
        val matcher = if (enabled) tagged and isEnabled() else tagged
        compose.waitUntil(timeoutMillis) {
            compose.onAllNodes(matcher, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
        }
        return compose.onNode(matcher, useUnmergedTree = true)
    }

    private fun waitForText(text: String) = compose.waitUntil(25_000) {
        compose.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty()
    }

    private fun setOffline(offline: Boolean) {
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        val state = if (offline) "enable" else "disable"
        ParcelFileDescriptor.AutoCloseInputStream(
            automation.executeShellCommand("cmd connectivity airplane-mode $state"),
        ).use { it.readBytes() }
        val connectivity = target.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        compose.waitUntil(15_000) { (connectivity.activeNetwork == null) == offline }
    }

    private fun recoverRejectedCreation(base: String, scope: String, token: String) {
        val container = (target.applicationContext as FemhoApplication).container
        val repository = container.repository(requireNotNull(container.account()))
        // Una versió anterior podia encuar l'alta abans de saber que la tipologia
        // era obligatòria. La resposta i el segon enviament passen pel servidor real.
        val title = "Recovered local task"
        val id = runBlocking {
            repository.createTask(scope, title, null).also { repository.flush() }
        }
        tag("sync-issues").performClick()
        val type = "sync-task-type-${argument("requiredTypeId")}"
        tag(type).assertIsDisplayed()
        tag("sync-keep-local").assertIsNotEnabled()
        tag("sync-keep-server").performScrollTo().performClick()
        tag("sync-confirm-discard").assertIsDisplayed()
        tag("sync-cancel-discard").performScrollTo().performClick()
        tag(type).performScrollTo().performClick()
        tag("sync-keep-local", enabled = true).performScrollTo().performClick()
        compose.waitUntil(25_000) {
            val tasks = request(base, "/api/v1/tasks?scope_id=$scope", token = token).getJSONArray("data")
            val saved = (0 until tasks.length()).map(tasks::getJSONObject).filter { it.getString("title") == title }
            saved.singleOrNull()?.let { it.getString("id") == id && it.optString("task_type_id") == argument("requiredTypeId") } == true
        }
        compose.waitUntil(15_000) { compose.onAllNodes(hasTestTag("sync-issues")).fetchSemanticsNodes().isEmpty() }
    }

    private fun waitForServer(base: String, scope: String, token: String) {
        compose.waitUntil(25_000) {
            val tasks = request(base, "/api/v1/tasks?scope_id=$scope", token = token).getJSONArray("data")
            (0 until tasks.length()).map(tasks::getJSONObject).any {
                it.getString("title") == "Independent offline task"
            }
        }
        val tasks = request(base, "/api/v1/tasks?scope_id=$scope", token = token).getJSONArray("data")
        val created = (0 until tasks.length()).map(tasks::getJSONObject).single {
            it.getString("title") == "Independent offline task"
        }
        assertEquals(argument("requiredTypeId"), created.getString("task_type_id"))
    }

    private fun grants(base: String, token: String): List<JSONObject> {
        val grants = request(base, "/api/v1/tokens", token = token).getJSONArray("data")
        return (0 until grants.length()).map(grants::getJSONObject)
    }

    private fun request(
        base: String,
        path: String,
        method: String = "GET",
        body: JSONObject? = null,
        token: String? = null,
        readTimeoutMillis: Int = 3_000,
    ): JSONObject {
        val connection = URL(base + path).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = method
            connection.connectTimeout = 3_000
        connection.readTimeout = readTimeoutMillis
            if (token != null) connection.setRequestProperty("Authorization", "Bearer $token")
            if (body != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write(body.toString().toByteArray()) }
            }
            check(connection.responseCode in 200..299) {
                "HTTP ${connection.responseCode} for $method $path"
            }
            return connection.inputStream.bufferedReader().use { JSONObject(it.readText()) }
        } finally {
            connection.disconnect()
        }
    }
}
