package com.joutio.refresh

import android.graphics.Color
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class JoutioLoadMoreModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("JoutioLoadMore")
    View(JoutioLoadMoreView::class) {
      Events("onLoad", "onPullMark")
      Prop("marks") { view: JoutioLoadMoreView, value: List<Double> -> view.marks = value }
      Prop("enabled") { view: JoutioLoadMoreView, value: Boolean -> view.loadEnabled = value }
      Prop("loading") { view: JoutioLoadMoreView, value: Boolean -> view.setLoading(value) }
      Prop("reducedMotion") { view: JoutioLoadMoreView, value: Boolean -> view.reduced = value }
      Prop("baseDuration") { view: JoutioLoadMoreView, value: Long -> view.baseDuration = value }
      Prop("exitDuration") { view: JoutioLoadMoreView, value: Long -> view.exitDuration = value }
      Prop("surfaceColor") { view: JoutioLoadMoreView, value: Color -> view.pill.surface = value.toArgb(); view.invalidate() }
      Prop("borderColor") { view: JoutioLoadMoreView, value: Color -> view.pill.border = value.toArgb(); view.invalidate() }
      Prop("textColor") { view: JoutioLoadMoreView, value: Color -> view.pill.text = value.toArgb(); view.invalidate() }
      Prop("accentColor") { view: JoutioLoadMoreView, value: Color -> view.pill.accent = value.toArgb(); view.invalidate() }
      Prop("mutedColor") { view: JoutioLoadMoreView, value: Color -> view.pill.muted = value.toArgb(); view.invalidate() }
      OnViewDestroys { view: JoutioLoadMoreView -> view.stop() }
    }
  }
}
