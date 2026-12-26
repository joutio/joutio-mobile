import ExpoModulesCore
import UIKit

public class JoutioLoadMoreModule: Module {
  public func definition() -> ModuleDefinition {
    Name("JoutioLoadMore")
    View(JoutioLoadMoreView.self) {
      Events("onLoad", "onPullMark")
      Prop("marks") { (view: JoutioLoadMoreView, value: [Double]) in view.marks = value }
      Prop("enabled") { (view: JoutioLoadMoreView, value: Bool) in view.enabled = value }
      Prop("loading") { (view: JoutioLoadMoreView, value: Bool) in view.setLoading(value) }
      Prop("reducedMotion") { (view: JoutioLoadMoreView, value: Bool) in view.reduced = value }
      Prop("baseDuration") { (view: JoutioLoadMoreView, value: Double) in view.baseDuration = value / 1000 }
      Prop("exitDuration") { (view: JoutioLoadMoreView, value: Double) in view.exitDuration = value / 1000 }
      Prop("surfaceColor") { (view: JoutioLoadMoreView, value: UIColor) in view.pill.surface = value }
      Prop("borderColor") { (view: JoutioLoadMoreView, value: UIColor) in view.pill.border = value }
      Prop("textColor") { (view: JoutioLoadMoreView, value: UIColor) in view.pill.text = value }
      Prop("accentColor") { (view: JoutioLoadMoreView, value: UIColor) in view.pill.accent = value }
      Prop("mutedColor") { (view: JoutioLoadMoreView, value: UIColor) in view.pill.muted = value }
    }
  }
}

/**
 * Suite d'une liste : posée dans le pied, autour de l'annonce, elle lit le rebond bas du défilement qui la contient.
 * Elle dessine la pastille sur l'annonce, qui s'efface dessous ; JS ne reçoit que `onLoad`.
 */
final class JoutioLoadMoreView: ExpoView {
  let onLoad = EventDispatcher()
  let onPullMark = EventDispatcher()
  let pill = JoutioPill()
  var enabled = true
  var reduced = false
  var baseDuration = 0.5
  var exitDuration = 0.2
  var marks: [Double] = []

  private weak var scroll: UIScrollView?
  private var observation: NSKeyValueObservation?
  private var link: CADisplayLink?
  private var giveUp: DispatchWorkItem?
  private var busy = false
  private var armed = false
  private var mark = 0
  private var pull = 0.0
  private var loading = Tween()
  private var kept = 0.0
  private var spinStart = 0.0
  private var popStart = 0.0
  /** Traction qui demande la suite, la même que `LOAD_MORE_THRESHOLD`. */
  private let threshold = 64.0

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    // Un calque et non une vue : Fabric gère seul les sous-vues.
    pill.layer.zPosition = 100
    layer.addSublayer(pill.layer)
  }

  private func attach() {
    var ancestor = superview
    while let view = ancestor, !(view is UIScrollView) { ancestor = view.superview }
    guard window != nil, let node = ancestor as? UIScrollView, node !== scroll else { return }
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

  override func willRemoveSubview(_ subview: UIView) {
    super.willRemoveSubview(subview)
    subview.alpha = 1
  }

  /** Dépassement du bas de la liste. */
  private var overscroll: Double {
    guard let node = scroll else { return 0 }
    let end = max(-node.adjustedContentInset.top, node.contentSize.height - node.bounds.height + node.adjustedContentInset.bottom)
    return max(0, Double(node.contentOffset.y - end))
  }

  private func scrolled() {
    guard !busy else { return }
    if enabled, let node = scroll, node.isTracking { reportMark(overscroll / threshold) }
    show(enabled ? overscroll : 0)
  }

  private func reportMark(_ progress: Double) {
    let next = marks.filter { progress >= $0 }.count
    guard next != mark else { return }
    mark = next
    onPullMark(["progress": progress])
  }

  private func show(_ next: Double) {
    pull = next
    let nowArmed = pull >= threshold
    if nowArmed && !armed && !reduced && !busy {
      popStart = CACurrentMediaTime()
      run()
    }
    armed = nowArmed
    render()
  }

  @objc private func panChanged(_ gesture: UIPanGestureRecognizer) {
    guard gesture.state == .ended || gesture.state == .cancelled else { return }
    // Après la demande de la suite : JS repart du repos, les crans du tiré suivant vibrent de nouveau.
    defer {
      if mark != 0 {
        mark = 0
        onPullMark(["progress": -1])
      }
    }
    guard gesture.state == .ended, enabled, !busy, let node = scroll, overscroll >= threshold else { return }
    let translation = gesture.translation(in: node)
    guard abs(translation.y) > abs(translation.x) else { return }
    setLoading(true)
    onLoad([:])
    // Chargement refusé par JS : la pastille ne reste pas.
    let work = DispatchWorkItem { [weak self] in self?.setLoading(false) }
    giveUp = work
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5, execute: work)
  }

  func setLoading(_ value: Bool) {
    giveUp?.cancel()
    giveUp = nil
    guard value != busy else { return }
    busy = value
    let now = CACurrentMediaTime()
    if value {
      spinStart = now
      kept = 1
      loading.animate(to: 1, duration: reduced ? 0 : baseDuration, now: now)
      show(threshold)
    } else {
      kept = 0
      loading.animate(to: 0, duration: reduced ? 0 : exitDuration, now: now)
      show(0)
    }
    run()
  }

  private func run() {
    guard link == nil, window != nil else { return }
    link = CADisplayLink(target: self, selector: #selector(frameTick))
    link?.add(to: .main, forMode: .common)
  }

  @objc private func frameTick() {
    let now = CACurrentMediaTime()
    loading.step(now)
    render()
    if !busy && !loading.running && now - popStart > 0.28 {
      link?.invalidate()
      link = nil
    }
  }

  private func render() {
    subviews.first?.alpha = CGFloat(1 - min(1, pull / (threshold * 0.35)))
    let now = CACurrentMediaTime()
    let popped = now - popStart
    let pop = popped < 0.12 ? 1 + 0.35 * popped / 0.12 : popped < 0.28 ? 1.35 - 0.35 * (popped - 0.12) / 0.16 : 1
    let turn = busy ? (now - spinStart) / (reduced ? 1.2 : 0.9) : 0
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    pill.layer.position = CGPoint(x: bounds.midX, y: bounds.midY)
    CATransaction.commit()
    pill.render(
      progress: pull / threshold, loading: loading.value, kept: kept, turn: turn.truncatingRemainder(dividingBy: 1),
      pop: pop, shown: 1, refreshing: busy, reduced: reduced
    )
  }

  deinit {
    detach()
    link?.invalidate()
  }
}
