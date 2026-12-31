package com.joutio.refresh

import android.graphics.Color
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class JoutioRefreshModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("JoutioRefresh")
    View(JoutioRefreshView::class) {
      Events("onPullRefresh", "onPullMark")
      Prop("refreshing") { view: JoutioRefreshView, value: Boolean -> view.setRefreshing(value) }
      Prop("reducedMotion") { view: JoutioRefreshView, value: Boolean -> view.reduced = value }
      Prop("threshold") { view: JoutioRefreshView, value: Float -> view.threshold = value }
      Prop("pillTop") { view: JoutioRefreshView, value: Float -> view.pillTop = value }
      Prop("hold") { view: JoutioRefreshView, value: Float -> view.hold = value }
      Prop("heroReach") { view: JoutioRefreshView, value: Float -> view.heroReach = value }
      Prop("heroHeight") { view: JoutioRefreshView, value: Float -> view.heroHeight = value }
      Prop("marks") { view: JoutioRefreshView, value: List<Double> -> view.marks = value }
      Prop("baseDuration") { view: JoutioRefreshView, value: Long -> view.baseDuration = value }
      Prop("exitDuration") { view: JoutioRefreshView, value: Long -> view.exitDuration = value }
      Prop("surfaceColor") { view: JoutioRefreshView, value: Color -> view.pill.surface = value.toArgb(); view.invalidate() }
      Prop("borderColor") { view: JoutioRefreshView, value: Color -> view.pill.border = value.toArgb(); view.invalidate() }
      Prop("textColor") { view: JoutioRefreshView, value: Color -> view.pill.text = value.toArgb(); view.invalidate() }
      Prop("accentColor") { view: JoutioRefreshView, value: Color -> view.pill.accent = value.toArgb(); view.invalidate() }
      Prop("mutedColor") { view: JoutioRefreshView, value: Color -> view.pill.muted = value.toArgb(); view.invalidate() }
      OnViewDestroys { view: JoutioRefreshView -> view.stop() }
    }
  }
}
