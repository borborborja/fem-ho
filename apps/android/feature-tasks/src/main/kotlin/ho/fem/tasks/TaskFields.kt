package ho.fem.tasks

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.text.format.DateFormat
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import ho.fem.designsystem.Femho
import ho.fem.designsystem.FemhoShape
import ho.fem.designsystem.FemhoSize
import ho.fem.designsystem.FemhoText
import ho.fem.model.Project
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

/** El valor és opcional. Esborrar-lo no ha d'obligar a obrir el selector. */
@Composable
private fun TaskField(
    label: String,
    value: String?,
    tag: String,
    clear: String,
    modifier: Modifier = Modifier,
    onClear: (() -> Unit)? = null,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(FemhoShape.input)
    Row(
        modifier = modifier.clip(shape).border(1.dp, Femho.colors.cardBorder, shape),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(
            modifier = Modifier.weight(1f)
                .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
                .heightIn(min = FemhoSize.touch)
                .padding(horizontal = 12.dp, vertical = 10.dp)
                .testTag(tag),
            verticalArrangement = Arrangement.Center,
        ) {
            Text(label, color = Femho.colors.inkSoft, fontSize = FemhoText.meta)
            Text(value ?: "＋", color = Femho.colors.ink, fontSize = FemhoText.body, fontWeight = FontWeight.SemiBold)
        }
        if (value != null && onClear != null) {
            IconButton(
                onClick = onClear,
                enabled = enabled,
                modifier = Modifier.testTag("$tag-clear")
                    .semantics { contentDescription = clear.replace("{field}", label) },
            ) {
                Text("×", color = Femho.colors.inkSoft)
            }
        }
    }
}

@Composable
fun TaskDateField(
    label: String,
    day: LocalDate?,
    zone: ZoneId,
    tag: String,
    clear: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    onChange: (LocalDate?) -> Unit,
) {
    val context = LocalContext.current
    val locale = LocalConfiguration.current.locales[0]
    val display = day?.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(locale))
    TaskField(label, display, tag, clear, modifier, onClear = { onChange(null) }, enabled = enabled) {
        val start = day ?: LocalDate.now(zone)
        DatePickerDialog(context, { _, year, month, date ->
            onChange(LocalDate.of(year, month + 1, date))
        }, start.year, start.monthValue - 1, start.dayOfMonth).show()
    }
}

@Composable
internal fun TaskTimeField(
    label: String,
    time: LocalTime?,
    zone: ZoneId,
    clear: String,
    modifier: Modifier,
    onChange: (String?) -> Unit,
) {
    val context = LocalContext.current
    val locale = LocalConfiguration.current.locales[0]
    val display = time?.format(DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT).withLocale(locale))
    TaskField(label, display, "task-due-time", clear, modifier, onClear = { onChange(null) }) {
        val start = time ?: LocalTime.now(zone)
        TimePickerDialog(context, { _, hour, minute ->
            onChange(LocalTime.of(hour, minute).format(DateTimeFormatter.ofPattern("HH:mm")))
        }, start.hour, start.minute, DateFormat.is24HourFormat(context)).show()
    }
}

/** En un àmbit amb molts projectes, les opcions no han d'empènyer les dates fora de la pantalla. */
@Composable
internal fun TaskProjectField(
    labels: TaskDetailLabels,
    projects: List<Project>,
    selected: String?,
    onChange: (String?) -> Unit,
) {
    if (projects.isEmpty() && selected == null) return
    var open by remember { mutableStateOf(false) }
    val current = projects.firstOrNull { it.id == selected }?.name ?: labels.noProject
    Box {
        TaskField(labels.project, "$current  ▾", "task-project", labels.clearField, Modifier.fillMaxWidth()) {
            open = true
        }
        DropdownMenu(
            expanded = open,
            onDismissRequest = { open = false },
            containerColor = Femho.colors.panelBg,
            tonalElevation = 0.dp,
            shadowElevation = if (Femho.isEink) 0.dp else 8.dp,
            shape = RoundedCornerShape(FemhoShape.card),
            border = BorderStroke(1.dp, Femho.colors.cardBorder),
            modifier = Modifier.width(300.dp).heightIn(max = 340.dp).testTag("task-project-menu"),
        ) {
            val options = listOf(null to labels.noProject) + projects.map { it.id to it.name }
            options.forEach { (id, name) ->
                val active = id == selected
                Text(
                    text = name,
                    color = Femho.colors.ink,
                    fontWeight = if (active) FontWeight.Bold else FontWeight.Normal,
                    fontSize = FemhoText.body,
                    modifier = Modifier.fillMaxWidth()
                        .background(if (active) Femho.colors.ghostBg else Femho.colors.panelBg)
                        .selectable(active, role = Role.RadioButton) {
                            open = false
                            onChange(id)
                        }
                        .heightIn(min = FemhoSize.touch)
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                        .testTag("task-project-${id ?: "none"}"),
                )
            }
        }
    }
}
