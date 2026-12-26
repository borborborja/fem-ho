package ho.fem.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import ho.fem.designsystem.Femho
import ho.fem.model.Project
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
internal fun ScopeProjects(
    scopeId: String,
    projects: List<Project>,
    clients: Boolean,
    labels: SettingsLabels,
    onCreate: suspend (String, String) -> Unit,
    onDelete: suspend (String) -> Unit,
) {
    val scope = rememberCoroutineScope()
    var name by rememberSaveable(scopeId) { mutableStateOf("") }
    var busy by remember(scopeId) { mutableStateOf(false) }
    var createFailed by remember(scopeId) { mutableStateOf(false) }
    var deleteFailed by remember(scopeId) { mutableStateOf(false) }
    var confirming by remember(scopeId) { mutableStateOf<Project?>(null) }
    val delete = if (clients) labels.clientDelete else labels.projectDelete

    Group(if (clients) labels.nounClient else labels.nounProject) {
        projects.forEach { project ->
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = project.name,
                    color = Femho.colors.ink,
                    modifier = Modifier.weight(1f).testTag("scope-project-${project.id}"),
                )
                TextButton(
                    enabled = !busy,
                    onClick = {
                        deleteFailed = false
                        confirming = project
                    },
                    modifier = Modifier.testTag("scope-project-delete-${project.id}"),
                ) { Text(labels.delete, color = Femho.colors.dangerText) }
            }
        }
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            OutlinedTextField(
                value = name,
                onValueChange = { name = it; createFailed = false },
                modifier = Modifier.weight(1f).testTag("scope-project-name-$scopeId"),
                label = { Text(if (clients) labels.clientName else labels.projectName) },
                singleLine = true,
                enabled = !busy,
                isError = createFailed,
            )
            Button(
                enabled = !busy && name.isNotBlank(),
                onClick = {
                    val draft = name.trim()
                    busy = true
                    createFailed = false
                    scope.launch {
                        try {
                            onCreate(scopeId, draft)
                            name = ""
                        } catch (e: CancellationException) {
                            throw e
                        } catch (_: Exception) {
                            createFailed = true
                        } finally {
                            busy = false
                        }
                    }
                },
                modifier = Modifier.testTag("scope-project-create-$scopeId"),
            ) { Text(labels.create) }
        }
        if (createFailed) Text(labels.errorGeneric, color = Femho.colors.dangerText)
    }

    confirming?.let { project ->
        AlertDialog(
            onDismissRequest = { if (!busy) confirming = null },
            title = { Text(delete) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    val prompt = if (clients) labels.clientDeleteConfirm else labels.projectDeleteConfirm
                    Text(prompt.replace("{name}", project.name))
                    if (deleteFailed) Text(labels.errorGeneric, color = Femho.colors.dangerText)
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { confirming = null },
                    enabled = !busy,
                    modifier = Modifier.testTag("scope-project-delete-cancel"),
                ) { Text(labels.scopeCancel) }
            },
            confirmButton = {
                TextButton(
                    enabled = !busy,
                    onClick = {
                        busy = true
                        deleteFailed = false
                        scope.launch {
                            try {
                                onDelete(project.id)
                                confirming = null
                            } catch (e: CancellationException) {
                                throw e
                            } catch (_: Exception) {
                                deleteFailed = true
                            } finally {
                                busy = false
                            }
                        }
                    },
                    modifier = Modifier.testTag("scope-project-delete-confirm"),
                ) { Text(labels.delete, color = Femho.colors.dangerText) }
            },
        )
    }
}
