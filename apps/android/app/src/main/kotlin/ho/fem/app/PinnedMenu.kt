package ho.fem.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import ho.fem.designsystem.Femho
import ho.fem.designsystem.FemhoText
import ho.fem.model.Checklist

/** El menú pot créixer i desplaçar-se sense empènyer el tauler fora de la pantalla. */
@Composable
internal fun PinnedMenu(pinned: List<Checklist>, onOpenList: (Checklist) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        TextButton(
            onClick = { open = true },
            modifier = Modifier.testTag("pinned-toggle"),
        ) {
            Text(
                text = stringResource(R.string.nav_pinned) + " (${pinned.size})",
                color = Femho.colors.inkSoft,
                fontSize = FemhoText.body,
                fontWeight = FontWeight.SemiBold,
            )
        }
        DropdownMenu(
            expanded = open,
            onDismissRequest = { open = false },
            containerColor = Femho.colors.panelBg,
            tonalElevation = 0.dp,
            modifier = Modifier.widthIn(max = 320.dp).heightIn(max = 420.dp),
        ) {
            pinned.forEach { checklist ->
                DropdownMenuItem(
                    modifier = Modifier.testTag("pinned-${checklist.id}"),
                    onClick = {
                        open = false
                        onOpenList(checklist)
                    },
                    text = {
                        Column {
                            Text(
                                text = checklist.taskTitle?.takeIf { it.isNotBlank() }
                                    ?.let { "$it · ${checklist.name}" } ?: checklist.name,
                                color = Femho.colors.ink,
                                fontSize = FemhoText.body,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = stringResource(R.string.nav_pinnedprogress)
                                    .replace("{done}", checklist.items.count { it.done }.toString())
                                    .replace("{total}", checklist.items.size.toString()),
                                color = Femho.colors.inkSoft,
                                fontSize = FemhoText.meta,
                            )
                        }
                    },
                )
            }
        }
    }
}
