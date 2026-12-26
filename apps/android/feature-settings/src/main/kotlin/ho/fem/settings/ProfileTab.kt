package ho.fem.settings

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import ho.fem.designsystem.Femho
import ho.fem.designsystem.FemhoText
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
internal fun PasswordField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    tag: String,
    enabled: Boolean = true,
    error: Boolean = false,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label) },
        singleLine = true,
        enabled = enabled,
        isError = error,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
        visualTransformation = PasswordVisualTransformation(),
        modifier = Modifier.fillMaxWidth().testTag(tag),
    )
}

private enum class Edit { NAME, GRAVATAR, PASSWORD }

@Composable
internal fun ProfileTab(
    labels: SettingsLabels,
    name: String,
    email: String,
    timezone: String,
    gravatarEnabled: Boolean,
    onSetName: suspend (String) -> Unit,
    onSetGravatar: suspend (Boolean) -> Unit,
    onChangePassword: suspend (String, String) -> Boolean,
) {
    val scope = rememberCoroutineScope()
    var nameDraft by rememberSaveable(name) { mutableStateOf(name) }
    // El nom pot sobreviure a un gir de pantalla. Les contrasenyes no han d'anar al Bundle.
    var current by remember { mutableStateOf("") }
    var next by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf<Edit?>(null) }
    var saved by remember { mutableStateOf<Edit?>(null) }
    var incorrect by remember { mutableStateOf(false) }

    fun resetMessage() {
        failed = null
        saved = null
        incorrect = false
    }

    fun submit(field: Edit, save: suspend () -> Unit) {
        if (busy) return
        busy = true
        resetMessage()
        scope.launch {
            try {
                save()
                if (!incorrect) saved = field
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                failed = field
            } finally {
                busy = false
            }
        }
    }

    Group(labels.tabs.profile) {
        OutlinedTextField(
            value = nameDraft,
            onValueChange = {
                nameDraft = it
                resetMessage()
            },
            label = { Text(labels.profileName) },
            singleLine = true,
            enabled = !busy,
            isError = failed == Edit.NAME,
            modifier = Modifier.fillMaxWidth().testTag("profile-name"),
        )
        Button(
            enabled = !busy && nameDraft.isNotBlank() && nameDraft.trim() != name,
            modifier = Modifier.testTag("profile-save"),
            onClick = {
                val value = nameDraft.trim()
                submit(Edit.NAME) {
                    onSetName(value)
                    nameDraft = value
                }
            },
        ) { Text(labels.navSave) }
        if (failed == Edit.NAME) Text(labels.errorGeneric, color = Femho.colors.dangerText)
        if (saved == Edit.NAME) Text(labels.profileSaved, color = Femho.colors.inkSoft)
        Text(labels.profileEmail, color = Femho.colors.inkSoft, fontSize = FemhoText.meta)
        Text(email.ifEmpty { "—" }, color = Femho.colors.ink)
        Text(labels.timezone, color = Femho.colors.inkSoft, fontSize = FemhoText.meta)
        Text(timezone.ifEmpty { "—" }, color = Femho.colors.ink)
    }

    Group("Gravatar") {
        Toggle(
            label = labels.gravatar,
            checked = gravatarEnabled,
            onChange = { value -> submit(Edit.GRAVATAR) { onSetGravatar(value) } },
            enabled = !busy,
            modifier = Modifier.testTag("profile-gravatar"),
        )
        if (failed == Edit.GRAVATAR) Text(labels.errorGeneric, color = Femho.colors.dangerText)
        Text(labels.gravatarHelp, color = Femho.colors.inkFaint, fontSize = FemhoText.meta)
    }

    Group(labels.changePassword) {
        PasswordField(
            value = current,
            onValueChange = {
                current = it
                resetMessage()
            },
            label = labels.currentPassword,
            tag = "profile-current-password",
            enabled = !busy,
            error = incorrect,
        )
        val tooShort = next.isNotEmpty() && next.length < 10
        PasswordField(
            value = next,
            onValueChange = {
                next = it
                resetMessage()
            },
            label = labels.newPassword,
            tag = "profile-new-password",
            enabled = !busy,
            error = tooShort,
        )
        when {
            tooShort -> Text(labels.passwordTooShort, color = Femho.colors.dangerText)
            incorrect -> Text(labels.wrongPassword, color = Femho.colors.dangerText)
            failed == Edit.PASSWORD -> Text(labels.errorGeneric, color = Femho.colors.dangerText)
            saved == Edit.PASSWORD -> Text(labels.passwordChanged, color = Femho.colors.inkSoft)
        }
        Button(
            enabled = !busy && current.isNotEmpty() && next.isNotEmpty() && !tooShort,
            modifier = Modifier.testTag("profile-password-save"),
            onClick = {
                submit(Edit.PASSWORD) {
                    if (onChangePassword(current, next)) {
                        current = ""
                        next = ""
                    } else {
                        incorrect = true
                    }
                }
            },
        ) { Text(labels.navSave) }
    }
}
