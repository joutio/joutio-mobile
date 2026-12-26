package com.joutio.refresh

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Rect
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.Window
import android.view.animation.DecelerateInterpolator
import android.widget.ScrollView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.lang.ref.WeakReference
import kotlin.math.*

/**
 * Suite d'une liste : posée dans le pied, autour de l'annonce, elle tire le défilement qui la contient. Elle dessine la
 * pastille sur l'annonce, qui s'efface dessous ; JS ne reçoit que `onLoad`.
 */
class JoutioLoadMoreView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  val onLoad by EventDispatcher()
  val onPullMark by EventDispatcher()
  var marks: List<Double> = emptyList()
  val pill = JoutioPill()
  var loadEnabled = true
  var reduced = false
  var baseDuration = 500L
  var exitDuration = 200L

  private val density = resources.displayMetrics.density
  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private var scroll: ScrollView? = null
  private var busy = false
  private var tracking = false
  private var horizontal = false
  private var startX = 0f
  private var lastY = 0f
  private var distance = 0f
  /** Traction visible (dp). */
  private var pull = 0f
  private var loading = 0f
  private var kept = 0f
  private var armed = false
  private var mark = 0
  private var spinStart = 0L
  private var popStart = 0L
  private var backAnimator: ValueAnimator? = null
  private var loadingAnimator: ValueAnimator? = null
  private val giveUp = Runnable { setLoading(false) }

  init {
    setWillNotDraw(false)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    var ancestor = parent
    while (ancestor != null && ancestor !is ScrollView) ancestor = ancestor.parent
    scroll = ancestor as? ScrollView
    if (scroll != null) WindowRouter.attach(appContext.currentActivity?.window, this)
  }

  override fun onDetachedFromWindow() {
    stop()
    super.onDetachedFromWindow()
  }

  override fun onViewRemoved(child: View) {
    super.onViewRemoved(child)
    child.alpha = 1f
  }

  fun stop() {
    removeCallbacks(giveUp)
    backAnimator?.cancel()
    loadingAnimator?.cancel()
    if (pull > 0f) {
      follow(0f)
      show(0f)
    }
    WindowRouter.detach(this)
    scroll = null
    busy = false
    tracking = false
    loading = 0f
    kept = 0f
  }

  private fun show(next: Float) {
    pull = next
    val nowArmed = pull >= THRESHOLD
    if (nowArmed && !armed && !reduced && !busy) popStart = SystemClock.uptimeMillis()
    armed = nowArmed
    getChildAt(0)?.alpha = 1f - min(1f, pull / (THRESHOLD * 0.35f))
    invalidate()
  }

  private fun report(progress: Float) {
    val next = marks.count { progress >= it }
    if (next == mark) return
    mark = next
    onPullMark(mapOf("progress" to progress))
  }

  /** Le contenu suit le doigt, comme au rebond d'iOS. */
  private fun follow(pulled: Float) {
    scroll?.getChildAt(0)?.translationY = -pulled * density
  }

  private fun letGo() {
    val from = pull
    backAnimator = animator(1f, 0f, 220L) {
      follow(from * it)
      // Pendant la lecture, la pastille reste à sa pleine taille.
      if (!busy) show(from * it)
    }
  }

  fun setLoading(value: Boolean) {
    removeCallbacks(giveUp)
    if (value == busy) return
    busy = value
    loadingAnimator?.cancel()
    if (value) {
      spinStart = SystemClock.uptimeMillis()
      kept = 1f
      show(THRESHOLD)
      loadingAnimator = animator(0f, 1f, baseDuration) { loading = it }
    } else {
      kept = 0f
      show(0f)
      loadingAnimator = animator(loading, 0f, exitDuration) { loading = it }
    }
  }

  private fun animator(from: Float, to: Float, duration: Long, update: (Float) -> Unit) =
    ValueAnimator.ofFloat(from, to).apply {
      this.duration = if (reduced) 0 else duration
      interpolator = DecelerateInterpolator()
      addUpdateListener {
        update(it.animatedValue as Float)
        invalidate()
      }
      start()
    }

  fun hit(event: MotionEvent): Boolean {
    val node = scroll ?: return false
    val bounds = Rect()
    return node.isShown && node.getGlobalVisibleRect(bounds) && bounds.contains(event.rawX.toInt(), event.rawY.toInt())
  }

  /** Vrai quand le geste est à la suite : la liste ne le reçoit plus. */
  fun observe(event: MotionEvent): Boolean {
    val node = scroll ?: return false
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        startX = event.x
        lastY = event.y
        distance = 0f
        tracking = false
        horizontal = false
      }
      MotionEvent.ACTION_MOVE -> {
        if (!loadEnabled || busy || event.pointerCount != 1) return false
        val dy = lastY - event.y
        lastY = event.y
        if (abs(event.x - startX) > slop && abs(event.x - startX) > abs(distance + dy)) horizontal = true
        if (horizontal) return false
        if (!tracking && !node.canScrollVertically(1) && dy > 0) {
          distance += dy
          if (distance > slop) {
            tracking = true
            backAnimator?.cancel()
            node.parent?.requestDisallowInterceptTouchEvent(true)
            val cancel = MotionEvent.obtain(event)
            cancel.action = MotionEvent.ACTION_CANCEL
            node.onTouchEvent(cancel)
            cancel.recycle()
          }
        } else if (tracking) {
          distance = max(0f, distance + dy)
        } else {
          distance = 0f
        }
        if (tracking) {
          val pulled = distance * 0.5f / density
          follow(pulled)
          show(pulled)
          report(pulled / THRESHOLD)
          return true
        }
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        if (!tracking) return false
        tracking = false
        node.parent?.requestDisallowInterceptTouchEvent(false)
        if (event.actionMasked == MotionEvent.ACTION_UP && pull >= THRESHOLD && loadEnabled && !busy) {
          setLoading(true)
          onLoad(mapOf<String, Any>())
          // Chargement refusé par JS : la pastille ne reste pas.
          postDelayed(giveUp, 500)
        }
        // Après la demande de la suite : JS repart du repos, les crans du tiré suivant vibrent de nouveau.
        if (mark != 0) {
          mark = 0
          onPullMark(mapOf("progress" to -1))
        }
        letGo()
        return true
      }
    }
    return tracking
  }

  override fun dispatchDraw(canvas: Canvas) {
    super.dispatchDraw(canvas)
    val now = SystemClock.uptimeMillis()
    val popped = now - popStart
    val pop = when {
      popped < 120 -> 1f + 0.35f * popped / 120f
      popped < 280 -> 1.35f - 0.35f * (popped - 120) / 160f
      else -> 1f
    }
    val period = if (reduced) 1200L else 900L
    val turn = if (busy) ((now - spinStart) % period) / period.toFloat() else 0f
    pill.draw(
      canvas, width / 2f, height / 2f, density,
      JoutioPill.State(pull / THRESHOLD, loading, kept, turn, pop, 1f, busy, reduced),
    )
    if (busy || popped < 280) postInvalidateOnAnimation()
  }

  private companion object {
    /** Traction qui demande la suite (dp), la même que `LOAD_MORE_THRESHOLD`. */
    const val THRESHOLD = 64f
  }
}

/**
 * Un seul observateur à la fenêtre de l'activité, avant que React ou TrueSheet n'interceptent le geste. La fenêtre
 * reprend son rappel quand le dernier pied s'en va.
 */
private object WindowRouter {
  private val controls = mutableListOf<WeakReference<JoutioLoadMoreView>>()
  private var window: Window? = null
  private var callback: Window.Callback? = null
  private var original: Window.Callback? = null
  private var current: JoutioLoadMoreView? = null
  private var intercepted = false

  fun attach(next: Window?, control: JoutioLoadMoreView) {
    if (next == null) return
    controls.removeAll { it.get() == null || it.get() === control }
    controls.add(WeakReference(control))
    if (window === next && next.callback === callback) return
    window = next
    val delegate = next.callback
    original = delegate
    val wrapper = object : Window.Callback by delegate {
      override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        if (event.actionMasked == MotionEvent.ACTION_DOWN) {
          current = controls.asReversed().firstNotNullOfOrNull { it.get()?.takeIf { view -> view.hit(event) } }
          intercepted = false
        }
        val consumed = current?.observe(event) == true
        if (consumed && !intercepted) {
          val cancel = MotionEvent.obtain(event)
          cancel.action = MotionEvent.ACTION_CANCEL
          delegate.dispatchTouchEvent(cancel)
          cancel.recycle()
          intercepted = true
        }
        val result = if (consumed || intercepted) true else delegate.dispatchTouchEvent(event)
        if (event.actionMasked == MotionEvent.ACTION_UP || event.actionMasked == MotionEvent.ACTION_CANCEL) {
          current = null
          intercepted = false
        }
        return result
      }
    }
    callback = wrapper
    next.callback = wrapper
  }

  fun detach(control: JoutioLoadMoreView) {
    controls.removeAll { it.get() == null || it.get() === control }
    if (current === control) current = null
    if (controls.isEmpty()) {
      if (window?.callback === callback) window?.callback = original
      window = null
      callback = null
      original = null
    }
  }
}
