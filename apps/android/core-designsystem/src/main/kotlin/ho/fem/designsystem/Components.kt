package ho.fem.designsystem

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp

/**
 * Els components de Fem-ho, en Compose. docs/04 §6.
 *
 * **Cap d'ells porta text en català**: els textos arriben com a paràmetre des de
 * `strings.xml`, que surt del mateix catàleg que la web (docs/03 §1, regla 3). Un
 * literal escrit aquí és una divergència garantida amb la web.
 *
 * Són els mateixos components que la web, amb els mateixos noms i les mateixes
 * decisions visuals. On la web fa servir `var(--card-bg)`, aquí es fa servir
 * `Femho.colors.cardBg`, que surt del mateix CSS.
 */

/**
 * El cercle d'estat de 22px.
 *
 * Fet: gradient de marca amb una marca. No fet: només vora de 2px. És el mateix gest a
 * tot el producte —kanban, llistes, subtasques— i per això és un component i no un
 * dibuix repetit.
 */
@Composable
fun StatusCircle(
    done: Boolean,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .size(FemhoSize.statusCircle)
            .clip(CircleShape)
            .then(
                if (done) {
                    Modifier.background(Femho.brandGradient2)
                } else {
                    Modifier.border(2.dp, Femho.colors.cardBorder, CircleShape)
                },
            )
            .toggleable(value = done, role = Role.Checkbox, onValueChange = { onClick() })
            .semantics { this.contentDescription = contentDescription },
        contentAlignment = Alignment.Center,
    ) {
        if (done) {
            Text("✓", color = Femho.onBrand, fontSize = FemhoText.meta, fontWeight = FontWeight.Bold)
        }
    }
}

/**
 * Un bloc desplegable de la targeta: les subtasques —sense nom— o una llista.
 *
 * La distinció es veu a l'epígraf i no a l'estructura: per a qui mira el tauler són el
 * mateix, coses que falten dins d'aquesta tasca.
 */
data class CardList(
    val id: String,
    /** `null` per al bloc de subtasques: no en té, i per això va sense caixa. */
    val name: String?,
    val pinned: Boolean = false,
    val pinLabel: String? = null,
    val onPinToggle: (() -> Unit)? = null,
    val items: List<CardListItem>,
)

data class CardListItem(
    val id: String,
    val text: String,
    val done: Boolean,
    val toggleLabel: String,
    val onToggle: () -> Unit,
    val subtaskActions: SubtaskRowActions? = null,
)

/**
 * El formulari d'afegir de la targeta. **Un sol camp**: `#Llista element` hi posa
 * l'ítem, i sense sigil és una subtasca. És el mateix gest que l'afegida ràpida.
 */
data class CardAddForm(
    val open: Boolean,
    val onToggle: () -> Unit,
    val toggleLabel: String,
    val placeholder: String,
    val text: String,
    val onText: (String) -> Unit,
    val onSubmit: () -> Unit,
)

enum class CalendarCardVariant { TASK, TODO, DOING }

@Composable
fun Modifier.taskCardSurface(calendar: CalendarCardVariant? = null): Modifier {
    val colors = Femho.colors
    val shape = RoundedCornerShape(FemhoShape.card)
    if (calendar == null) return clip(shape).background(colors.cardBg).border(1.dp, colors.cardBorder, shape)

    // La proposta en curs es reconeix pel traç, inclús sense distingir els accents de color.
    if (calendar == CalendarCardVariant.DOING) {
        return clip(shape).background(colors.cardBg.copy(alpha = colors.cardBg.alpha * 0.6f))
            .drawWithContent {
                drawContent()
                val stroke = 2.dp.toPx()
                val inset = stroke / 2f
                val dash = PathEffect.dashPathEffect(floatArrayOf(5.dp.toPx(), 4.dp.toPx()))
                drawRoundRect(
                    color = colors.inkSoft.copy(alpha = 0.75f),
                    topLeft = Offset(inset, inset),
                    size = Size(size.width - stroke, size.height - stroke),
                    cornerRadius = CornerRadius(FemhoShape.card.toPx() - inset),
                    style = Stroke(stroke, pathEffect = dash),
                )
            }
    }

    val accent = if (colors.ink.luminance() > 0.5f) colors.plouBlue else colors.plouBlueInk
    val tint = if (calendar == CalendarCardVariant.TODO) 0.08f else 0f
    val surface = clip(shape)
        .background(if (tint == 0f) colors.cardBg else accent.copy(alpha = tint).compositeOver(colors.cardBg))
        .border(1.dp, if (tint == 0f) colors.cardBorder else accent.copy(alpha = 0.42f), shape)
    // Només es tenyeix la superfície. El text i els controls mantenen el contrast habitual.
    return surface.drawWithContent {
        drawContent()
        val width = if (calendar == CalendarCardVariant.TASK) 3.dp.toPx() else 5.dp.toPx()
        val left = if (layoutDirection == LayoutDirection.Ltr) 0f else size.width - width
        drawRect(accent, Offset(left, 0f), Size(width, size.height))
    }
}

/** La targeta d'una tasca. L'acció de la barra lateral depèn de la columna (docs/02 §4). */
@Composable
fun TaskCard(
    title: String,
    modifier: Modifier = Modifier,
    project: String? = null,
    time: String? = null,
    aiModeLabel: String? = null,
    checklistProgress: String? = null,
    done: Boolean = false,
    toggleLabel: String = "",
    onToggle: (() -> Unit)? = {},
    onOpen: (() -> Unit)? = {},
    /** El pany de l'agent: "L'agent hi treballa". Si hi és, la targeta es veu 🔒. */
    lockLabel: String? = null,
    /** La marca d'atenció: "Espera resposta". Punt amb recompte al commutador d'IA. */
    attentionLabel: String? = null,
    /** Reclamar des del kanban de la IA: torna la tasca al tauler humà. */
    claimLabel: String? = null,
    onClaim: (() -> Unit)? = null,
    /**
     * La fletxa de la barra dreta: mou la targeta una columna endavant.
     *
     * Si hi és, la barra és una fletxa; si no, és la casella d'estat. Substitueix els
     * dos botons "→ Per fer" i "→ Fent" que hi havia sota el títol.
     */
    onAdvance: (() -> Unit)? = null,
    advanceLabel: String = "",
    /** El llapis del peu. Al mòbil surt sempre: no hi ha ratolí per revelar-lo. */
    onEdit: (() -> Unit)? = null,
    editLabel: String = "",
    lists: List<CardList> = emptyList(),
    listsExpanded: Boolean = false,
    /**
     * "▸ Llistes (2)". **És el que decideix si el commutador surt**, i no `lists`: amb
     * la targeta plegada encara no s'ha demanat cap ítem, i el número ve de l'agregat
     * del tauler.
     */
    listsToggleLabel: String? = null,
    onToggleLists: () -> Unit = {},
    addForm: CardAddForm? = null,
    onLongPress: (() -> Unit)? = null,
    longPressLabel: String? = null,
    extraMetadata: (@Composable () -> Unit)? = null,
    /** Una acció independent al peu de la barra d'estat. */
    railAction: (@Composable () -> Unit)? = null,
    calendar: CalendarCardVariant? = null,
) {
    val openAction = if (onLongPress == null) {
        onOpen?.let { Modifier.clickable(onClick = it) } ?: Modifier
    } else {
        Modifier.combinedClickable(
            role = Role.Button,
            onLongClickLabel = longPressLabel,
            onLongClick = onLongPress,
            onClick = { onOpen?.invoke() },
        )
    }
    Row(
        modifier = modifier
            .fillMaxWidth()
            .taskCardSurface(calendar)
            .height(IntrinsicSize.Min)
            .testTag("task-card"),
    ) {
    Column(
        modifier = Modifier
            .weight(1f)
            .then(openAction)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(FemhoSize.cardGap),
    ) {
        // Les accions comparteixen peu amb les metadades o amb Llistes i deixen
        // que el títol aprofiti totes les línies disponibles.
        val actions: (@Composable () -> Unit)? = if (onClaim != null || onEdit != null || addForm != null) ({
            Row(
                horizontalArrangement = Arrangement.spacedBy(3.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (onClaim != null) {
                    CardActionIcon(
                        label = claimLabel.orEmpty(),
                        onClick = onClaim,
                        testTag = "card-claim",
                    ) { ReturnGlyph() }
                }
                if (onEdit != null) {
                    CardActionIcon(
                        label = editLabel,
                        onClick = onEdit,
                        testTag = "card-edit",
                    ) { PencilGlyph() }
                }
                if (addForm != null) {
                    CardActionIcon(
                        label = addForm.toggleLabel,
                        onClick = addForm.onToggle,
                        testTag = "card-add-toggle",
                    ) { ListPlusGlyph() }
                }
            }
        }) else null

        val metadata = listOfNotNull(
            lockLabel?.let { "🔒 $it" },
            attentionLabel?.let { "◉ $it" },
            project,
            time,
            aiModeLabel,
            checklistProgress,
        )
        val hasMetadata = metadata.isNotEmpty() || extraMetadata != null
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = title,
                color = if (done) Femho.colors.inkFaint else Femho.colors.ink,
                fontSize = FemhoText.cardTitle,
                fontWeight = FontWeight.SemiBold,
                lineHeight = FemhoText.cardTitle * 1.3f,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.fillMaxWidth(),
            )

            if (hasMetadata || (listsToggleLabel == null && actions != null)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (hasMetadata) {
                        FlowRow(
                            modifier = Modifier.weight(1f),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            metadata.forEach { Pill(it) }
                            extraMetadata?.invoke()
                        }
                    }
                    if (listsToggleLabel == null) actions?.invoke()
                }
            }
        }

        if (listsToggleLabel != null) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = listsToggleLabel,
                    color = Femho.colors.inkSoft,
                    fontSize = FemhoText.meta,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .clickable(onClick = onToggleLists)
                        .padding(vertical = 2.dp)
                        .testTag("card-lists-toggle"),
                )
                actions?.invoke()
            }
        }

        /**
         * **Les subtasques van nues i les llistes en caixa.**
         *
         * Al disseny anterior totes dues portaven caixa i epígraf; ara la distinció es
         * veu sense dir-la: el que no té nom és el que pertoca a la tasca i prou.
         */
        if (listsExpanded) {
            lists.forEach { list ->
                if (list.name == null) {
                    Column(
                        modifier = Modifier.fillMaxWidth().testTag("card-list"),
                        verticalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        list.items.forEach { item ->
                            androidx.compose.runtime.key(item.id) {
                                val actions = item.subtaskActions
                                if (actions == null) {
                                    ChecklistRow(item.text, item.done, item.toggleLabel, item.onToggle)
                                } else {
                                    SubtaskRow(item.text, item.done, item.toggleLabel, item.onToggle, actions)
                                }
                            }
                        }
                    }
                    return@forEach
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(FemhoShape.input))
                        .background(Femho.colors.tagBg)
                        .padding(horizontal = 10.dp, vertical = 8.dp)
                        .testTag("card-list"),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = list.name,
                            color = Femho.colors.ink,
                            fontSize = FemhoText.meta,
                            fontWeight = FontWeight.Bold,
                        )
                        if (list.pinLabel != null && list.onPinToggle != null) {
                            CardActionIcon(
                                label = list.pinLabel,
                                onClick = list.onPinToggle,
                                testTag = "card-list-pin",
                                tint = if (list.pinned) {
                                    Femho.colors.plouBlueInk
                                } else {
                                    Femho.colors.inkFaint
                                },
                            ) { PinGlyph(filled = list.pinned) }
                        }
                    }
                    list.items.forEach { item ->
                        ChecklistRow(
                            text = item.text,
                            done = item.done,
                            toggleLabel = item.toggleLabel,
                            onToggle = item.onToggle,
                        )
                    }
                }
            }
        }

        /**
         * Afegir, amb **un sol camp**: `#Llista element` va a la llista i sense sigil
         * és una subtasca. El botó de la cantonada l'obre; el teclat el tanca amb Enter.
         */
        if (listsExpanded && addForm != null && addForm.open) {
            androidx.compose.material3.OutlinedTextField(
                value = addForm.text,
                onValueChange = addForm.onText,
                singleLine = true,
                placeholder = { Text(addForm.placeholder, fontSize = FemhoText.meta) },
                keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(
                    imeAction = androidx.compose.ui.text.input.ImeAction.Done,
                ),
                keyboardActions = androidx.compose.foundation.text.KeyboardActions(
                    onDone = { addForm.onSubmit() },
                ),
                modifier = Modifier.fillMaxWidth().testTag("card-add-item"),
            )
        }

    }

    /**
     * La barra de la dreta ocupa tota l'alçada de la targeta.
     *
     * **A la bústia i a "Per fer" és una fletxa**; a "Fent" i a "Fet", la casella
     * d'estat. Quan hi ha una segona acció, cadascuna té la seva àrea tàctil.
     */
    if (onAdvance != null || onToggle != null || railAction != null) Column(
        modifier = Modifier
            .width(if (railAction == null) 26.dp else FemhoSize.touch)
            .fillMaxHeight()
            .background(Femho.colors.ghostBg)
            .testTag("card-rail"),
    ) {
        if (onAdvance != null || onToggle != null) Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .then(if (railAction == null) Modifier else Modifier.heightIn(min = FemhoSize.touch))
                .then(
                    if (onAdvance == null && done) Modifier.background(Femho.brandGradient2)
                    else Modifier,
                )
                .clickable(
                    role = Role.Button,
                    onClick = { if (onAdvance != null) onAdvance() else onToggle?.invoke() },
                )
                .semantics { contentDescription = if (onAdvance != null) advanceLabel else toggleLabel }
                .testTag(if (onAdvance != null) "card-advance" else "card-toggle-done"),
            contentAlignment = Alignment.Center,
        ) {
            when {
                onAdvance != null -> ChevronGlyph()
                done -> Text("✓", color = Femho.onBrand, fontSize = FemhoText.body, fontWeight = FontWeight.Bold)
                else -> CircleGlyph()
            }
        }
        railAction?.invoke()
    }
    }
}

@Composable
fun Pill(text: String, modifier: Modifier = Modifier, background: Color? = null) {
    Text(
        text = text,
        color = Femho.colors.tagText,
        fontSize = FemhoText.meta,
        modifier = modifier
            .clip(RoundedCornerShape(FemhoShape.pill))
            .background(background ?: Femho.colors.tagBg)
            .padding(horizontal = 8.dp, vertical = 2.dp),
    )
}

/**
 * Una columna del tauler.
 *
 * La variant `inbox` és **visualment una altra cosa** (brief línia 39): targeta sòlida
 * amb fons de targeta, vora completa i ombra, contra el contenidor tènue de les altres
 * tres.
 */
@Composable
fun KanbanColumn(
    modifier: Modifier = Modifier,
    inbox: Boolean = false,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(FemhoShape.column))
            .background(if (inbox) Femho.colors.cardBg else Femho.colors.columnBg)
            .border(1.dp, Femho.colors.cardBorder, RoundedCornerShape(FemhoShape.column))
            .padding(8.dp),
        verticalArrangement = Arrangement.spacedBy(FemhoSize.cardGap),
        content = content,
    )
}

/** Estat buit amb **frase sencera**, mai un guió (docs/00, docs/02 §12). */
@Composable
fun EmptyState(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        color = Femho.colors.inkFaint,
        fontSize = FemhoText.body,
        modifier = modifier.padding(vertical = 10.dp, horizontal = 4.dp),
    )
}

/** El chip d'un àmbit. Actiu: el color de l'àmbit amb text sobre marca. */
@Composable
fun ScopeChip(
    label: String,
    color: Color,
    active: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .heightIn(min = FemhoSize.touch)
            .clip(RoundedCornerShape(FemhoShape.pill))
            .toggleable(value = active, role = Role.Checkbox, onValueChange = { onClick() }),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            color = if (active) Femho.onBrand else Femho.colors.inkSoft,
            fontSize = FemhoText.body,
            fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier
                .clip(RoundedCornerShape(FemhoShape.pill))
                .background(if (active) color else Femho.colors.ghostBg)
                .padding(horizontal = 12.dp, vertical = 6.dp),
        )
    }
}

/**
 * Un ítem de llista senzilla: casella rodona i text. Res més (P1).
 */
@Composable
fun ChecklistRow(
    text: String,
    done: Boolean,
    toggleLabel: String,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
    strikeWhenDone: Boolean = true,
    titleModifier: Modifier = Modifier,
    trailing: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier = modifier.fillMaxWidth().padding(vertical = 7.dp),
        horizontalArrangement = Arrangement.spacedBy(11.dp),
        verticalAlignment = Alignment.Top,
    ) {
        StatusCircle(done = done, contentDescription = toggleLabel, onClick = onToggle)
        Text(
            text = text,
            color = if (done) Femho.colors.inkFaint else Femho.colors.ink,
            fontSize = FemhoText.cardTitle,
            textDecoration = if (done && strikeWhenDone) {
                androidx.compose.ui.text.style.TextDecoration.LineThrough
            } else {
                null
            },
            modifier = Modifier.weight(1f).then(titleModifier),
        )
        trailing?.invoke()
    }
}


/** El botó d'icona de la cantonada de la targeta. 19dp, com al disseny mòbil. */
@Composable
private fun CardActionIcon(
    label: String,
    onClick: () -> Unit,
    testTag: String,
    tint: Color? = null,
    content: @Composable () -> Unit,
) {
    Box(
        modifier = Modifier
            .size(19.dp)
            .clip(CircleShape)
            .clickable(role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label }
            .testTag(testTag),
        contentAlignment = Alignment.Center,
    ) {
        androidx.compose.runtime.CompositionLocalProvider(
            androidx.compose.material3.LocalContentColor provides (tint ?: Femho.colors.inkFaint),
        ) {
            content()
        }
    }
}

/**
 * Les icones, dibuixades amb `Canvas` i no amb un `.svg` a `res/`.
 *
 * Són quatre traços i així viuen al costat del component que les fa servir, amb el
 * mateix gruix de traç que la web (1.8) i el color que els doni qui les munta.
 */
@Composable
private fun PencilGlyph() {
    GlyphCanvas { scope, color, stroke ->
        with(scope) {
            drawLine(color, Offset(size.width * 0.50f, size.height * 0.83f), Offset(size.width * 0.87f, size.height * 0.83f), stroke, StrokeCap.Round)
            val path = Path().apply {
                moveTo(size.width * 0.69f, size.height * 0.15f)
                lineTo(size.width * 0.85f, size.height * 0.31f)
                lineTo(size.width * 0.29f, size.height * 0.79f)
                lineTo(size.width * 0.13f, size.height * 0.83f)
                lineTo(size.width * 0.17f, size.height * 0.67f)
                close()
            }
            drawPath(path, color, style = Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }
}

@Composable
private fun ListPlusGlyph() {
    GlyphCanvas { scope, color, stroke ->
        with(scope) {
            for ((y, right) in listOf(0.25f to 0.54f, 0.5f to 0.54f, 0.75f to 0.37f)) {
                drawLine(color, Offset(size.width * 0.17f, size.height * y), Offset(size.width * right, size.height * y), stroke, StrokeCap.Round)
            }
            drawLine(color, Offset(size.width * 0.71f, size.height * 0.58f), Offset(size.width * 0.71f, size.height * 0.87f), stroke, StrokeCap.Round)
            drawLine(color, Offset(size.width * 0.56f, size.height * 0.73f), Offset(size.width * 0.87f, size.height * 0.73f), stroke, StrokeCap.Round)
        }
    }
}

/** Reclamar: la fletxa de tornar, per al botó de reclamar del kanban de la IA. */
@Composable
private fun ReturnGlyph() {
    GlyphCanvas { scope, color, stroke ->
        with(scope) {
            drawLine(color, Offset(size.width * 0.85f, size.height * 0.5f), Offset(size.width * 0.22f, size.height * 0.5f), stroke, StrokeCap.Round)
            val path = Path().apply {
                moveTo(size.width * 0.4f, size.height * 0.25f)
                lineTo(size.width * 0.18f, size.height * 0.5f)
                lineTo(size.width * 0.4f, size.height * 0.75f)
            }
            drawPath(path, color, style = Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }
}

@Composable
private fun PinGlyph(filled: Boolean) {
    GlyphCanvas { scope, color, stroke ->
        with(scope) {
            val path = Path().apply {
                moveTo(size.width * 0.5f, size.height * 0.9f)
                cubicTo(size.width * 0.25f, size.height * 0.66f, size.width * 0.25f, size.height * 0.42f, size.width * 0.5f, size.height * 0.42f)
                cubicTo(size.width * 0.75f, size.height * 0.42f, size.width * 0.75f, size.height * 0.66f, size.width * 0.5f, size.height * 0.9f)
                close()
            }
            drawCircle(color, radius = size.minDimension * 0.26f, center = Offset(size.width * 0.5f, size.height * 0.42f), style = if (filled) Fill else Stroke(width = stroke))
            drawPath(path, color, style = if (filled) Fill else Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }
}

@Composable
private fun GlyphCanvas(draw: (DrawScope, Color, Float) -> Unit) {
    val color = androidx.compose.material3.LocalContentColor.current
    val stroke = with(androidx.compose.ui.platform.LocalDensity.current) { 1.4.dp.toPx() }
    Canvas(modifier = Modifier.size(12.dp)) { draw(this, color, stroke) }
}


/** La fletxa de la barra dreta: mou la targeta una columna endavant. */
@Composable
private fun ChevronGlyph() {
    val color = Femho.colors.inkSoft
    val stroke = with(androidx.compose.ui.platform.LocalDensity.current) { 1.8.dp.toPx() }
    Canvas(modifier = Modifier.size(14.dp)) {
        val path = Path().apply {
            moveTo(size.width * 0.37f, size.height * 0.25f)
            lineTo(size.width * 0.62f, size.height * 0.5f)
            lineTo(size.width * 0.37f, size.height * 0.75f)
        }
        drawPath(path, color, style = Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
}

/** La casella buida de "Fent": el mateix cercle de sempre, ara a la barra. */
@Composable
private fun CircleGlyph() {
    val color = Femho.colors.inkSoft
    val stroke = with(androidx.compose.ui.platform.LocalDensity.current) { 1.8.dp.toPx() }
    Canvas(modifier = Modifier.size(15.dp)) {
        drawCircle(color, radius = size.minDimension * 0.375f, style = Stroke(width = stroke))
    }
}
