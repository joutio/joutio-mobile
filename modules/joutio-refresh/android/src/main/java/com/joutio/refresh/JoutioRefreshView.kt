package com.joutio.refresh

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.animation.DecelerateInterpolator
import com.facebook.react.uimanager.util.ReactFindViewUtil
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.*

/**
 * Parent de défilement imbriqué : la liste lui transmet ce qu'elle ne peut pas défiler. Aucun toucher n'est intercepté,
 * le défilement et les rails horizontaux restent au système.
 */
class JoutioRefreshView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  val onPullRefresh by EventDispatcher()
  val onPullMark by EventDispatcher()
  val pill = JoutioPill()
  var reduced = false
  var threshold = 72f
  /** Haut de la pastille (dp). Pas `top` : React le lirait comme le style de mise en page. */
  var pillTop = 0f
  var marks: List<Double> = emptyList()
  /** Place gardée pendant la lecture (dp) : la pastille et sa marge, ou ce que le zoom de l'image sait couvrir. */
  var hold = 56f
  /** Hauteur de l'image d'en-tête (dp), 0 sans image. Sous une image, le contenu du défilement descend, pas la liste. */
  var heroHeight = 0f
  private var hero: View? = null
  var baseDuration = 500L
  var exitDuration = 200L

  private val density = resources.displayMetrics.density
  private var target: ViewGroup? = null
  /** Distance tirée par le doigt, avant résistance (px). */
  private var raw = 0f
  /** Traction visible (dp). */
  private var pull = 0f
  private var held = 0f
  private var loading = 0f
  private var kept = 0f
  private var leftHold = -1f
  /** Ce que JS dit de la lecture (prop). */
  private var refreshing = false
  /** La pastille tourne et la page est retenue : dès le relâcher, sans attendre JS. */
  private var spinning = false
  /** Traction au relâcher, en part du seuil : l'étirement de la pastille se relâche avec la retenue. */
  private var released = 1f
  private var cancelled = false
  private var armed = false
  private var mark = 0
  private var spinStart = 0L
  private var popStart = 0L
  private var pullAnimator: ValueAnimator? = null
  private var holdAnimator: ValueAnimator? = null
  private val scrollListener = ViewTreeObserver.OnScrollChangedListener { if (held > 0f || loading > 0f) apply() }
  private val giveUp = Runnable { if (!refreshing) finishSpin() }

  init {
    setWillNotDraw(false)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnScrollChangedListener(scrollListener)
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnScrollChangedListener(scrollListener)
    stop()
    super.onDetachedFromWindow()
  }

  fun stop() {
    removeCallbacks(giveUp)
    pullAnimator?.cancel()
    holdAnimator?.cancel()
  }

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (event.actionMasked == MotionEvent.ACTION_DOWN) cancelled = false
    if (event.actionMasked == MotionEvent.ACTION_CANCEL) cancelled = true
    return super.dispatchTouchEvent(event)
  }

  override fun onStartNestedScroll(child: View, target: View, nestedScrollAxes: Int): Boolean =
    nestedScrollAxes and View.SCROLL_AXIS_VERTICAL != 0

  override fun onNestedScrollAccepted(child: View, target: View, axes: Int) {
    super.onNestedScrollAccepted(child, target, axes)
    this.target = target as? ViewGroup
    pullAnimator?.cancel()
    removeCallbacks(giveUp)
    // Ressaisie pendant le retour : le tiré repart d'où la page en est, sans saut.
    raw = rawOf(pull)
  }

  /** Le doigt remonte alors que la page est tirée : la traction se referme avant que la liste ne défile. */
  override fun onNestedPreScroll(target: View, dx: Int, dy: Int, consumed: IntArray) {
    if (dy <= 0 || raw <= 0f) return
    val used = min(dy.toFloat(), raw)
    drag(raw - used)
    consumed[1] = ceil(used).toInt()
  }

  override fun onNestedScroll(target: View, dxConsumed: Int, dyConsumed: Int, dxUnconsumed: Int, dyUnconsumed: Int) {
    if (dyUnconsumed < 0) drag(raw - dyUnconsumed)
  }

  override fun onStopNestedScroll(child: View) {
    super.onStopNestedScroll(child)
    release()
  }

  private fun release() {
    val felt = mark != 0
    mark = 0
    // Après la demande de lecture : JS repart du repos, les crans du tiré suivant vibrent de nouveau.
    if (felt) post { onPullMark(mapOf("progress" to -1)) }
    if (pull <= 0f) return
    if (!cancelled && !refreshing && !spinning && pull >= threshold) {
      // La retenue part tout de suite de là où le doigt a laissé la page : un seul mouvement jusqu'au repos.
      startSpin()
      onPullRefresh(mapOf<String, Any>())
      // Lecture refusée par JS : la page ne reste pas tirée.
      postDelayed(giveUp, 500)
    } else {
      settle()
    }
  }

  private fun drag(next: Float) {
    raw = next
    pull = (1f - 1f / (raw / density * RESISTANCE / DIMENSION + 1f)) * DIMENSION
    if (!spinning) report(pull / threshold)
    val nowArmed = pull >= threshold
    if (nowArmed && !armed && !reduced && !spinning) {
      popStart = SystemClock.uptimeMillis()
    }
    armed = nowArmed
    apply()
  }

  /** Distance du doigt qui donne cette traction : l'inverse de la résistance. */
  private fun rawOf(pulled: Float) = if (pulled <= 0f) 0f else (1f / (1f - pulled / DIMENSION) - 1f) * DIMENSION / RESISTANCE * density

  private fun report(progress: Float) {
    val next = marks.count { progress >= it }
    if (next == mark) return
    mark = next
    onPullMark(mapOf("progress" to progress))
  }

  private fun settle() {
    raw = 0f
    armed = false
    animatePull(0f)
  }

  private fun animatePull(to: Float) {
    pullAnimator?.cancel()
    pullAnimator = animator(pull, to, 220L) { pull = it }
  }

  private fun animator(from: Float, to: Float, duration: Long, update: (Float) -> Unit) =
    ValueAnimator.ofFloat(from, to).apply {
      this.duration = if (reduced) 0 else duration
      interpolator = DecelerateInterpolator()
      addUpdateListener {
        update(it.animatedValue as Float)
        apply()
      }
      start()
    }

  fun setRefreshing(value: Boolean) {
    if (value == refreshing) return
    refreshing = value
    removeCallbacks(giveUp)
    if (!value) finishSpin() else if (!spinning) startSpin()
  }

  private fun startSpin() {
    spinning = true
    holdAnimator?.cancel()
    leftHold = -1f
    released = max(1f, pull / threshold)
    kept = min(1f, pull / threshold)
    spinStart = SystemClock.uptimeMillis()
    armed = false
    // Retenue exprimée en part de `hold`, au-delà de 1 tant que la page est plus bas que sa place : aucun saut.
    val from = max(held, shown(pull) / hold)
    pullAnimator?.cancel()
    pull = 0f
    raw = 0f
    held = from
    holdAnimator = animator(0f, 1f, baseDuration) {
      loading = it
      held = from + (1f - from) * it
    }
    apply()
  }

  private fun finishSpin() {
    if (!spinning) return
    spinning = false
    holdAnimator?.cancel()
    kept = 0f
    leftHold = max(0f, lift() - scrollDp())
    val from = held
    val loaded = loading
    holdAnimator = animator(1f, 0f, exitDuration) {
      loading = loaded * it
      held = from * it
    }
    apply()
  }

  private fun scrollDp() = (target?.scrollY ?: 0) / density

  /** Place retenue sous le contenu pendant la lecture, refermée par le défilement. */
  private fun lift() = held * hold * max(0f, 1f - max(0f, scrollDp()) / 120f)

  /** Course visible pour cette traction : sous une image, elle tend vers `hold` sans le dépasser (`heroPull`). */
  private fun shown(pulled: Float) = if (heroHeight > 0f && pulled > 0f) pulled * hold / (pulled + hold) else pulled

  private fun shift() = max(lift(), shown(pull))

  private fun apply() {
    if (heroHeight > 0f) {
      target?.getChildAt(0)?.translationY = shift() * density
      zoom(max(0f, shift() - max(0f, scrollDp())))
    } else {
      getChildAt(0)?.translationY = shift() * density
    }
    invalidate()
  }

  /**
   * L'image grandit de la place à couvrir, bas fixe. Elle est posée dans une vue que seul le natif transforme : la
   * parallaxe de Reanimated reste sur son parent.
   */
  private fun zoom(cover: Float) {
    val view = hero?.takeIf { it.isAttachedToWindow }
      ?: target?.let { ReactFindViewUtil.findView(it, HERO_ID) }.also { hero = it }
      ?: return
    val scale = 1f + cover / heroHeight
    view.scaleX = scale
    view.scaleY = scale
    view.translationY = -cover / 2f * density
  }

  override fun dispatchDraw(canvas: Canvas) {
    super.dispatchDraw(canvas)
    val shownScroll = scrollDp() - shift()
    val shown = if (leftHold >= 0f && loading > 0f) {
      if (leftHold > 0f) min(1f, max(0f, -shownScroll / leftHold)) else 0f
    } else {
      1f - min(1f, max(0f, shownScroll + hold * loading) / 32f)
    }
    val now = SystemClock.uptimeMillis()
    val popped = now - popStart
    val pop = when {
      popped < 120 -> 1f + 0.35f * popped / 120f
      popped < 280 -> 1.35f - 0.35f * (popped - 120) / 160f
      else -> 1f
    }
    val period = if (reduced) 1200L else 900L
    // Le point tourne encore pendant la sortie : l'arrêter le ramènerait d'un coup à sa place.
    val turning = spinning || loading > 0f
    val turn = if (turning) ((now - spinStart) % period) / period.toFloat() else 0f
    val progress = if (spinning) 1f + (released - 1f) * (1f - loading) else pull / threshold
    pill.draw(
      canvas, width / 2f, (pillTop + 8f + 20f) * density, density,
      JoutioPill.State(progress, loading, kept, turn, pop, shown, spinning, reduced),
    )
    if (turning || popped < 280) postInvalidateOnAnimation()
  }

  private companion object {
    const val HERO_ID = "joutio-hero"
    /** La résistance du rebond d'iOS. */
    const val RESISTANCE = 0.55f
    const val DIMENSION = 600f
  }
}
