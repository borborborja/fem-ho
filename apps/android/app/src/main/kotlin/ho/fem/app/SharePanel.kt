package ho.fem.app

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import ho.fem.designsystem.EmptyState
import ho.fem.designsystem.Femho
import ho.fem.designsystem.FemhoShape
import ho.fem.designsystem.FemhoText
import ho.fem.model.CalendarDate
import ho.fem.model.Checklist
import ho.fem.model.ShareAccess
import ho.fem.model.SharePermission
import ho.fem.model.ShareSummary
import ho.fem.model.Task
import ho.fem.tasks.TaskDateField
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

/** La fitxa i els ajustos han de mostrar la mateixa destinació i els mateixos permisos. */
@Composable
internal fun SharePanel(model: AppViewModel, task: Task? = null, checklists: List<Checklist> = emptyList()) {
    val timezone by model.profileTimezone.collectAsStateWithLifecycle()
    val zone = remember(timezone) { runCatching { ZoneId.of(timezone) }.getOrElse { ZoneId.systemDefault() } }
    val locale = LocalConfiguration.current.locales[0]
    val format = remember(locale, zone) {
        DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM, FormatStyle.SHORT)
            .withLocale(locale).withZone(zone)
    }
    val created by model.taskShare.collectAsStateWithLifecycle()
    var open by rememberSaveable(task?.id) { mutableStateOf(false) }
    var entries by remember(task?.id) { mutableStateOf<List<ShareSummary>?>(null) }
    var failed by remember { mutableStateOf(false) }
    var revision by remember { mutableIntStateOf(0) }
    var confirming by remember { mutableStateOf<ShareSummary?>(null) }
    LaunchedEffect(task?.id, created.shareId, revision) {
        failed = false
        try {
            entries = model.shares()
        } catch (error: Exception) {
            if (error is CancellationException) throw error
            failed = true
        }
    }

    if (task != null) {
        TextButton(onClick = { open = true }, modifier = Modifier.testTag("task-share")) {
            Text(stringResource(R.string.share_title))
        }
        if (open || created.url != null || created.busy) {
            CreateShareDialog(model, task, checklists, zone, created) {
                if (!created.busy) {
                    open = false
                    model.clearTaskShare()
                }
            }
        }
    }
    when {
        failed -> ShareRetry { revision++ }
        entries == null -> Text(stringResource(R.string.state_loading), color = Femho.colors.inkSoft)
        task == null && entries.isNullOrEmpty() -> EmptyState(stringResource(R.string.settings_empty_shares))
    }
    val prefix = if (task == null) "share" else "task-share"
    entries.orEmpty().forEach { item ->
        if (task != null && item.taskId != task.id && checklists.none { it.id == item.checklistId }) return@forEach
        key(item.id) {
            ShareEntry(item, prefix, format, model) { confirming = item }
        }
    }
    confirming?.let { item ->
        RevokeShareDialog(item, model, format, { confirming = null }) {
            // Si el refresc falla després del DELETE, l'enllaç tampoc ha de semblar actiu.
            entries = entries?.map { if (it.id == item.id) it.copy(revokedAt = Instant.now().toString()) else it }
            confirming = null
            revision++
        }
    }
}

@Composable
private fun permissionText(permission: SharePermission): String = stringResource(
    when (permission) {
        SharePermission.VIEW -> R.string.share_permission_view
        SharePermission.CHECK -> R.string.share_permission_check
        SharePermission.COMMENT -> R.string.share_permission_comment
    },
)

private fun instant(value: String?) = value?.let { runCatching { Instant.parse(it) }.getOrNull() }

@Composable
private fun ShareEntry(
    item: ShareSummary,
    prefix: String,
    format: DateTimeFormatter,
    model: AppViewModel,
    onRevoke: () -> Unit,
) {
    val title = item.targetTitle ?: stringResource(R.string.share_targetunavailable)
    val kind = stringResource(if (item.taskId == null) R.string.share_checklist else R.string.share_task)
    val permission = permissionText(item.permission)
    val password = if (item.hasPassword) stringResource(R.string.share_protected) else null
    val name = if (item.requireName) stringResource(R.string.share_named) else null
    val views = listOfNotNull(item.views, item.maxViews).joinToString(" / ")
    val expiry = instant(item.expiresAt)
    Column(
        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(FemhoShape.card))
            .background(Femho.colors.cardBg).padding(12.dp).testTag("$prefix-${item.id}"),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text("$kind · $title", color = Femho.colors.ink, fontWeight = FontWeight.SemiBold)
        Text(listOfNotNull(permission, password, name).joinToString(" · "), color = Femho.colors.inkSoft, fontSize = FemhoText.body)
        instant(item.createdAt)?.let {
            Text("${stringResource(R.string.share_created)} ${format.format(it)}", color = Femho.colors.inkSoft, fontSize = FemhoText.body)
        }
        expiry?.let {
            Text("${stringResource(R.string.share_expiresat)} ${format.format(it)}", color = Femho.colors.inkSoft, fontSize = FemhoText.body)
        }
        Text("${stringResource(R.string.share_accesses)} · $views", color = Femho.colors.ink, fontSize = FemhoText.body)
        val state = when {
            item.revokedAt != null -> R.string.share_revoked
            expiry != null && !expiry.isAfter(Instant.now()) -> R.string.share_ended
            item.maxViews?.let { it <= item.views } == true -> R.string.share_limitreached
            else -> null
        }
        if (state != null) Text(stringResource(state), color = Femho.colors.ink, fontWeight = FontWeight.Bold)
        if (item.views > 0) VisitHistory(model, item.id, format)
        if (item.revokedAt == null) {
            TextButton(onClick = onRevoke, modifier = Modifier.testTag("$prefix-revoke-${item.id}")) {
                Text(stringResource(R.string.share_revoke), color = Femho.colors.dangerText)
            }
        }
    }
}

@Composable
private fun ShareRetry(reload: () -> Unit) {
    Text(stringResource(R.string.share_loadingfailed), color = Femho.colors.dangerText)
    TextButton(onClick = reload) { Text(stringResource(R.string.nav_retry)) }
}

@Composable
private fun VisitHistory(model: AppViewModel, id: String, format: DateTimeFormatter) {
    var open by remember { mutableStateOf(false) }
    TextButton(onClick = { open = !open }, modifier = Modifier.testTag("share-visits-$id")) {
        Text(stringResource(R.string.share_lastaccess))
    }
    if (!open) return
    var rows by remember { mutableStateOf<List<ShareAccess>?>(null) }
    var failed by remember { mutableStateOf(false) }
    var revision by remember { mutableIntStateOf(0) }
    LaunchedEffect(id, revision) {
        failed = false
        try {
            rows = model.shareVisits(id)
        } catch (error: Exception) {
            if (error is CancellationException) throw error
            failed = true
        }
    }
    when {
        failed -> ShareRetry { revision++ }
        rows == null -> Text(stringResource(R.string.state_loading))
        else -> rows.orEmpty().forEach { access ->
            Text(
                listOfNotNull(access.label, instant(access.lastSeen)?.let(format::format)).joinToString(" · "),
                color = Femho.colors.inkSoft, fontSize = FemhoText.body,
            )
        }
    }
}

@Composable
private fun RevokeShareDialog(
    item: ShareSummary,
    model: AppViewModel,
    format: DateTimeFormatter,
    onClose: () -> Unit,
    onRevoked: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    AlertDialog(
        onDismissRequest = { if (!busy) onClose() },
        title = { Text(stringResource(R.string.share_revoke)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(item.targetTitle ?: stringResource(R.string.share_targetunavailable), fontWeight = FontWeight.Bold)
                instant(item.createdAt)?.let { Text(format.format(it)) }
                Text(stringResource(R.string.share_revokeconfirm))
                if (failed) Text(stringResource(R.string.share_revokefailed), color = Femho.colors.dangerText)
            }
        },
        confirmButton = {
            TextButton(
                enabled = !busy,
                onClick = {
                    busy = true
                    scope.launch {
                        try {
                            model.revokeShare(item.id)
                            onRevoked()
                        } catch (error: Exception) {
                            if (error is CancellationException) throw error
                            failed = true
                        } finally {
                            busy = false
                        }
                    }
                },
                modifier = Modifier.testTag("share-revoke-confirm"),
            ) { Text(stringResource(R.string.share_revoke), color = Femho.colors.dangerText) }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onClose, modifier = Modifier.testTag("share-revoke-cancel")) {
                Text(stringResource(R.string.nav_cancel))
            }
        },
    )
}

private const val MIN_SHARE_PASSWORD_LENGTH = 6

@Composable
private fun CreateShareDialog(
    model: AppViewModel,
    task: Task,
    checklists: List<Checklist>,
    zone: ZoneId,
    state: AppViewModel.TaskShareState,
    onClose: () -> Unit,
) {
    var listId by rememberSaveable(task.id) { mutableStateOf<String?>(null) }
    val selectedList = checklists.find { it.id == listId }
    // Si la llista desapareix durant la sincronització, no podem passar a
    // compartir tota la tasca de manera implícita.
    val missingList = listId != null && selectedList == null
    var permission by rememberSaveable { mutableStateOf(SharePermission.VIEW) }
    var requireName by rememberSaveable { mutableStateOf(false) }
    // El secret no es desa al Bundle. Si Android refà el diàleg abans de l'enviament,
    // cal tornar-lo a escriure per no crear per descuit un enllaç sense protecció.
    var hasPassword by rememberSaveable { mutableStateOf(false) }
    var password by remember { mutableStateOf("") }
    var expiry by rememberSaveable { mutableStateOf<LocalDate?>(null) }
    var limit by rememberSaveable { mutableStateOf("") }
    val maxViews = limit.toIntOrNull()
    val invalidPassword = hasPassword && password.length < MIN_SHARE_PASSWORD_LENGTH
    val invalidDate = expiry?.isBefore(LocalDate.now(zone)) == true
    val invalidLimit = limit.isNotEmpty() &&
        (limit.any { it !in '0'..'9' } || maxViews == null || maxViews < 1)
    val link = state.url
    var copied by remember(link) { mutableStateOf<Boolean?>(null) }
    AlertDialog(
        onDismissRequest = { if (!state.busy) onClose() },
        title = { Text(stringResource(if (link == null) R.string.share_title else R.string.share_url)) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(task.title, fontWeight = FontWeight.SemiBold)
                if (link != null) {
                    selectedList?.let { Text("${stringResource(R.string.share_checklist)} · ${it.name}") }
                    SelectionContainer {
                        Text(link, modifier = Modifier.testTag("task-share-url"))
                    }
                    Text(stringResource(R.string.share_oncewarning))
                    if (copied == false) Text(stringResource(R.string.share_copyfailed), color = Femho.colors.dangerText)
                } else {
                    if (checklists.isNotEmpty() || missingList) {
                        ShareDestination(checklists, listId, enabled = !state.busy) {
                            if (it != listId) permission = SharePermission.VIEW
                            listId = it
                        }
                    }
                    if (missingList) ShareFieldError(stringResource(R.string.share_targetunavailable))
                    Text(stringResource(R.string.share_permission))
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SharePermission.entries.forEach { option ->
                            if (listId != null && option == SharePermission.COMMENT) return@forEach
                            FilterChip(
                                selected = option == permission,
                                onClick = { permission = option },
                                enabled = !state.busy,
                                label = { Text(permissionText(option)) },
                                modifier = Modifier.testTag("task-share-permission-${option.name.lowercase()}"),
                            )
                        }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth().testTag("task-share-require-name")
                            .toggleable(requireName, enabled = !state.busy, role = Role.Checkbox) { requireName = it }
                            .padding(vertical = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Checkbox(checked = requireName, onCheckedChange = null, enabled = !state.busy)
                        Text(stringResource(R.string.share_requirename))
                    }
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it; hasPassword = it.isNotEmpty() },
                        modifier = Modifier.fillMaxWidth().testTag("task-share-password"),
                        singleLine = true,
                        enabled = !state.busy,
                        isError = invalidPassword,
                        label = { Text(stringResource(R.string.share_password)) },
                        placeholder = { Text(stringResource(R.string.share_passwordplaceholder)) },
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    )
                    if (invalidPassword) ShareFieldError(
                        stringResource(R.string.error_weak_share_password).replace("{min}", MIN_SHARE_PASSWORD_LENGTH.toString()),
                    )
                    TaskDateField(
                        label = stringResource(R.string.share_expiresat),
                        day = expiry,
                        zone = zone,
                        tag = "task-share-expires",
                        enabled = !state.busy,
                        clear = stringResource(R.string.task_clearfield),
                        modifier = Modifier.fillMaxWidth(),
                    ) { expiry = it }
                    if (invalidDate) ShareFieldError(stringResource(R.string.share_pastdate))
                    OutlinedTextField(
                        value = limit,
                        onValueChange = { limit = it },
                        modifier = Modifier.fillMaxWidth().testTag("task-share-maxviews"),
                        singleLine = true,
                        enabled = !state.busy,
                        isError = invalidLimit,
                        label = { Text(stringResource(R.string.share_maxviews)) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    )
                    if (invalidLimit) ShareFieldError(stringResource(R.string.error_invalid_share_views))
                    if (state.failed) ShareFieldError(stringResource(R.string.share_createfailed))
                }
            }
        },
        confirmButton = {
            if (link == null) {
                Button(
                    onClick = {
                        model.createTaskShare(
                            task, listId, permission.name.lowercase(), requireName, password.takeIf { hasPassword },
                            expiry?.let { CalendarDate.lastInstantOfDay(it, zone).toString() }, maxViews,
                        )
                    },
                    enabled = !state.busy && !missingList && !invalidPassword && !invalidDate && !invalidLimit,
                    modifier = Modifier.testTag("task-share-create"),
                ) { Text(stringResource(if (state.busy) R.string.state_loading else R.string.nav_create)) }
            } else {
                Button(
                    onClick = { copied = runCatching { model.copyShareLink(link) }.isSuccess },
                    modifier = Modifier.testTag("task-share-copy"),
                ) { Text(stringResource(if (copied == true) R.string.tokens_copied else R.string.tokens_copy)) }
            }
        },
        dismissButton = {
            TextButton(onClick = onClose, enabled = !state.busy, modifier = Modifier.testTag("task-share-close")) {
                Text(stringResource(R.string.nav_close))
            }
        },
    )
}

@Composable
private fun ShareDestination(
    lists: List<Checklist>,
    listId: String?,
    enabled: Boolean,
    onSelect: (String?) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    val whole = stringResource(R.string.share_wholetask)
    val kind = stringResource(R.string.share_checklist)
    val name = if (listId == null) whole else lists.find { it.id == listId }
        ?.let { "$kind · ${it.name}" } ?: stringResource(R.string.share_targetunavailable)
    Box {
        OutlinedButton(
            onClick = { expanded = true },
            enabled = enabled,
            modifier = Modifier.fillMaxWidth().testTag("task-share-target"),
        ) { Text("$name  ▾") }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            DropdownMenuItem(
                text = { Text(whole) },
                onClick = { expanded = false; onSelect(null) },
                modifier = Modifier.testTag("task-share-whole"),
            )
            lists.forEach { list ->
                DropdownMenuItem(
                    text = { Text("$kind · ${list.name}") },
                    onClick = { expanded = false; onSelect(list.id) },
                    modifier = Modifier.testTag("task-share-checklist-${list.id}"),
                )
            }
        }
    }
}

@Composable
private fun ShareFieldError(message: String) {
    Text(message, color = Femho.colors.dangerText, modifier = Modifier.testTag("task-share-error"))
}
