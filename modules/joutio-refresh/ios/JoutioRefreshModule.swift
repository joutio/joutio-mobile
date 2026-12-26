import ExpoModulesCore
import UIKit

public class JoutioRefreshModule: Module {
  public func definition() -> ModuleDefinition {
    Name("JoutioRefresh")
    View(JoutioRefreshView.self) {
      Events("onPullRefresh", "onPullMark")
      Prop("refreshing") { (view: JoutioRefreshView, value: Bool) in view.setRefreshing(value) }
      Prop("reducedMotion") { (view: JoutioRefreshView, value: Bool) in view.reduced = value }
      Prop("threshold") { (view: JoutioRefreshView, value: Double) in view.threshold = value }
      Prop("pillTop") { (view: JoutioRefreshView, value: Double) in view.pillTop = value }
      Prop("marks") { (view: JoutioRefreshView, value: [Double]) in view.marks = value }
      Prop("baseDuration") { (view: JoutioRefreshView, value: Double) in view.baseDuration = value / 1000 }
      Prop("exitDuration") { (view: JoutioRefreshView, value: Double) in view.exitDuration = value / 1000 }
      Prop("surfaceColor") { (view: JoutioRefreshView, value: UIColor) in view.pill.surface = value }
      Prop("borderColor") { (view: JoutioRefreshView, value: UIColor) in view.pill.border = value }
      Prop("textColor") { (view: JoutioRefreshView, value: UIColor) in view.pill.text = value }
      Prop("accentColor") { (view: JoutioRefreshView, value: UIColor) in view.pill.accent = value }
      Prop("mutedColor") { (view: JoutioRefreshView, value: UIColor) in view.pill.muted = value }
    }
  }
}

/** Valeur animée, avancée par le `CADisplayLink` de la vue. */
struct Tween {
  private(set) var value = 0.0
  private var from = 0.0
  private var to = 0.0
  private var start = 0.0
  private var duration = 0.0

  var running: Bool { duration > 0 }

  mutating func animate(to target: Double, duration: Double, now: Double) {
    from = value
    to = target
    start = now
    self.duration = duration
    if duration <= 0 { value = target }
  }

  mutating func step(_ now: Double) {
    guard running else { return }
    let t = min(1, (now - start) / duration)
    value = from + (to - from) * (1 - pow(1 - t, 3))
    if t >= 1 { duration = 0 }
  }
}

final class JoutioRefreshView: ExpoView {
  let onPullRefresh = EventDispatcher()
  let onPullMark = EventDispatcher()
  let pill = JoutioPill()
  var reduced = false
  var threshold = 72.0
  var pillTop = 0.0
  var marks: [Double] = []
  var baseDuration = 0.5
  var exitDuration = 0.2

  private weak var scroll: UIScrollView?
  private var observation: NSKeyValueObservation?
  private var link: CADisplayLink?
  private var refreshing = false
  private var pending = false
  private var armed = false
  private var mark = 0
  private var held = Tween()
  private var loading = Tween()
  private var kept = 0.0
  private var leftHold = -1.0
  private var spinStart = 0.0
  private var popStart = 0.0
  /** Place gardée pendant la lecture : la pastille et sa marge. */
  private let hold = 56.0

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    // Un calque et non une vue : Fabric gère seul les sous-vues.
    pill.layer.zPosition = 100
    layer.addSublayer(pill.layer)
  }

  private func findScroll(_ view: UIView) -> UIScrollView? {
    if let result = view as? UIScrollView { return result }
    return view.subviews.lazy.compactMap { self.findScroll($0) }.first
  }

  private func attach() {
    guard window != nil, let node = findScroll(self), node !== scroll else { return }
    detach()
    scroll = node
    node.alwaysBounceVertical = true
    node.panGestureRecognizer.addTarget(self, action: #selector(panChanged))
    observation = node.observe(\.contentOffset, options: [.new]) { [weak self] _, _ in self?.scrolled() }
  }

  private func detach() {
    observation?.invalidate()
    observation = nil
    scroll?.panGestureRecognizer.removeTarget(self, action: #selector(panChanged))
    scroll = nil
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    attach()
    render()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window == nil {
      detach()
      link?.invalidate()
      link = nil
    } else {
      DispatchQueue.main.async { [weak self] in self?.attach() }
    }
  }

  private var offset: Double {
    guard let node = scroll else { return 0 }
    return Double(node.contentOffset.y + node.adjustedContentInset.top)
  }

  private var pull: Double { max(0, -offset) }

  private func scrolled() {
    if let node = scroll, node.isTracking, !refreshing { reportMark(pull / threshold) }
    let next = pull >= threshold
    if next && !armed && !reduced && !refreshing {
      popStart = CACurrentMediaTime()
      run()
    }
    armed = next
    render()
  }

  private func reportMark(_ progress: Double) {
    let next = marks.filter { progress >= $0 }.count
    guard next != mark else { return }
    mark = next
    onPullMark(["progress": progress])
  }

  @objc private func panChanged(_ gesture: UIPanGestureRecognizer) {
    guard gesture.state == .ended || gesture.state == .cancelled else { return }
    // Après la demande de lecture : JS repart du repos, les crans du tiré suivant vibrent de nouveau.
    defer {
      if mark != 0 {
        mark = 0
        onPullMark(["progress": -1])
      }
    }
    guard gesture.state == .ended, !refreshing, !pending, pull >= threshold else { return }
    pending = true
    onPullRefresh([:])
  }

  func setRefreshing(_ value: Bool) {
    guard value != refreshing else { return }
    refreshing = value
    pending = false
    let now = CACurrentMediaTime()
    if value {
      leftHold = -1
      kept = min(1, pull / threshold)
      spinStart = now
      held.animate(to: 1, duration: reduced ? 0 : baseDuration, now: now)
      loading.animate(to: 1, duration: reduced ? 0 : baseDuration, now: now)
    } else {
      kept = 0
      leftHold = max(0, -(offset - lift))
      held.animate(to: 0, duration: reduced ? 0 : exitDuration, now: now)
      loading.animate(to: 0, duration: reduced ? 0 : exitDuration, now: now)
    }
    run()
    render()
  }

  private var lift: Double { held.value * hold * max(0, 1 - max(0, offset) / 120) }

  private func run() {
    guard link == nil, window != nil else { return }
    link = CADisplayLink(target: self, selector: #selector(frameTick))
    link?.add(to: .main, forMode: .common)
  }

  @objc private func frameTick() {
    let now = CACurrentMediaTime()
    held.step(now)
    loading.step(now)
    render()
    if !refreshing && !held.running && !loading.running && now - popStart > 0.28 {
      link?.invalidate()
      link = nil
    }
  }

  private func render() {
    subviews.first?.transform = CGAffineTransform(translationX: 0, y: CGFloat(lift))
    let shownScroll = offset - lift
    var shown = 1.0
    if leftHold >= 0 && loading.value > 0 {
      shown = leftHold > 0 ? min(1, max(0, -shownScroll / leftHold)) : 0
    } else {
      shown = 1 - min(1, max(0, shownScroll + hold * loading.value) / 32)
    }
    let now = CACurrentMediaTime()
    let popped = now - popStart
    let pop = popped < 0.12 ? 1 + 0.35 * popped / 0.12 : popped < 0.28 ? 1.35 - 0.35 * (popped - 0.12) / 0.16 : 1
    let turn = refreshing ? (now - spinStart) / (reduced ? 1.2 : 0.9) : 0
    pill.layer.position = CGPoint(x: bounds.midX, y: CGFloat(pillTop + 8) + JoutioPill.disc / 2)
    pill.render(
      progress: pull / threshold, loading: loading.value, kept: kept, turn: turn.truncatingRemainder(dividingBy: 1),
      pop: pop, shown: shown, refreshing: refreshing, reduced: reduced
    )
  }

  deinit {
    detach()
    link?.invalidate()
  }
}
