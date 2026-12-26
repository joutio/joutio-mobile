package com.joutio.refresh

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import kotlin.math.*

/** Pastille et marque « j » du logo (repère 100 de `logo-mark.svg`), en dp ; mêmes courbes que `JoutioPill.swift`. */
class JoutioPill {
  var surface = 0
  var border = 0
  var text = 0
  var accent = 0
  var muted = 0

  private val scale = 26f / 80f
  private val homeX = (60f - 8f - 40f) * scale
  private val homeY = (24f - 13f - 40f) * scale
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val path = Path().apply {
    fun x(value: Float) = (value - 48f) * scale
    fun y(value: Float) = (value - 53f) * scale
    moveTo(x(60f), y(44f))
    lineTo(x(60f), y(66f))
    arcTo(x(24f), y(48f), x(60f), y(84f), 0f, 90f, false)
    lineTo(x(36f), y(84f))
  }

  class State(
    val progress: Float, val loading: Float, val kept: Float, val turn: Float,
    val pop: Float, val shown: Float, val refreshing: Boolean, val reduced: Boolean,
  )

  companion object {
    /** Durée du « pop » du point quand la traction s'arme (ms). */
    private const val POP_MS = 280L

    fun popping(elapsed: Long) = elapsed < POP_MS

    fun popScale(elapsed: Long) = when {
      elapsed < 120 -> 1f + 0.35f * elapsed / 120f
      popping(elapsed) -> 1.35f - 0.35f * (elapsed - 120) / 160f
      else -> 1f
    }

    /** Part du tour accomplie par le point, plus lent sous mouvement réduit. */
    fun turn(elapsed: Long, reduced: Boolean): Float {
      val period = if (reduced) 1200L else 900L
      return (elapsed % period) / period.toFloat()
    }
  }

  /** Centre de la pastille en (`x`, `y`) pixels. */
  fun draw(canvas: Canvas, x: Float, y: Float, density: Float, state: State) {
    val reached = min(1f, state.progress)
    val amount = maxOf(state.loading, state.kept, reached)
    val alpha = min(1f, amount * 1.6f) * state.shown
    if (alpha <= 0f) return
    val over = max(0f, state.progress - 1f)
    val stretch = over / (1 + over)
    val tilt = if (state.reduced || state.loading > 0f) 0f else (reached - 1f) * 90f

    canvas.save()
    canvas.translate(x, y)
    canvas.scale(density, density)
    if (!state.reduced) {
      canvas.translate(0f, 12f * stretch)
      val grown = 0.6f + 0.4f * amount + 0.12f * stretch
      canvas.scale(grown, grown)
    }
    paint.style = Paint.Style.FILL
    fill(surface, alpha)
    canvas.drawCircle(0f, 0f, 20f, paint)
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = 1f
    fill(border, alpha)
    canvas.drawCircle(0f, 0f, 19.5f, paint)

    canvas.save()
    if (!state.reduced) {
      canvas.rotate(tilt)
      val shrunk = 1f - 0.12f * state.loading
      canvas.scale(shrunk, shrunk)
    }
    paint.strokeWidth = 10f * scale
    paint.strokeCap = Paint.Cap.ROUND
    paint.strokeJoin = Paint.Join.ROUND
    fill(text, alpha)
    canvas.drawPath(path, paint)
    canvas.restore()

    val homeRadius = hypot(homeX, homeY)
    val radius = if (state.reduced) homeRadius else homeRadius + (15.5f - homeRadius) * state.loading
    val turned = if (state.reduced) 0.0 else Math.toRadians(tilt.toDouble()) + state.turn * 2 * PI
    val angle = atan2(homeY, homeX) + turned.toFloat()
    paint.style = Paint.Style.FILL
    val lit = state.refreshing || state.loading > 0f || state.progress >= 1f
    fill(if (lit) accent else muted, alpha * if (state.reduced && state.refreshing) 1f - 0.6f * state.turn else 1f)
    canvas.drawCircle(radius * cos(angle), radius * sin(angle), 7f * scale * state.pop, paint)
    canvas.restore()
  }

  private fun fill(color: Int, alpha: Float) {
    paint.color = color
    paint.alpha = ((color ushr 24) * alpha).toInt()
  }
}
