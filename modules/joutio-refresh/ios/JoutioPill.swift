import UIKit

/** Pastille et marque « j » du logo (repère 100 de `logo-mark.svg`) ; mêmes courbes que `JoutioPill.kt`. */
final class JoutioPill {
  static let disc: CGFloat = 40
  private static let markSize: CGFloat = 26
  private static let scale = markSize / 80
  private static let dotSize = 14 * scale
  private static let home = CGPoint(x: (60 - 8 - 40) * scale, y: (24 - 13 - 40) * scale)
  private static let orbit: CGFloat = 15.5

  let layer = CALayer()
  private let mark = CAShapeLayer()
  private let dot = CALayer()

  var surface = UIColor.white { didSet { layer.backgroundColor = surface.cgColor } }
  var border = UIColor.lightGray { didSet { layer.borderColor = border.cgColor } }
  var text = UIColor.black { didSet { mark.strokeColor = text.cgColor } }
  var accent = UIColor.orange
  var muted = UIColor.gray

  init() {
    let size = Self.disc
    layer.bounds = CGRect(x: 0, y: 0, width: size, height: size)
    layer.cornerRadius = size / 2
    layer.borderWidth = 1
    layer.opacity = 0

    let scale = Self.scale
    let inset = (size - Self.markSize) / 2
    func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
      CGPoint(x: inset + (x - 8) * scale, y: inset + (y - 13) * scale)
    }
    let path = UIBezierPath()
    path.move(to: point(60, 44))
    path.addLine(to: point(60, 66))
    path.addArc(withCenter: point(42, 66), radius: 18 * scale, startAngle: 0, endAngle: .pi / 2, clockwise: true)
    path.addLine(to: point(36, 84))
    mark.frame = layer.bounds
    mark.path = path.cgPath
    mark.fillColor = nil
    mark.lineWidth = 10 * scale
    mark.lineCap = .round
    mark.lineJoin = .round
    layer.addSublayer(mark)

    dot.bounds = CGRect(x: 0, y: 0, width: Self.dotSize, height: Self.dotSize)
    dot.cornerRadius = Self.dotSize / 2
    layer.addSublayer(dot)
  }

  func render(progress: Double, loading: Double, kept: Double, turn: Double, pop: Double, shown: Double, refreshing: Bool, reduced: Bool) {
    let reached = min(1, progress)
    let amount = max(loading, kept, reached)
    let over = max(0, progress - 1)
    let stretch = over / (1 + over)
    let tilt = reduced || loading > 0 ? 0 : (reached - 1) * Double.pi / 2
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    layer.opacity = Float(min(1, amount * 1.6) * shown)
    var disc = CATransform3DIdentity
    if !reduced {
      let grown = CGFloat(0.6 + 0.4 * amount + 0.12 * stretch)
      disc = CATransform3DScale(CATransform3DMakeTranslation(0, CGFloat(12 * stretch), 0), grown, grown, 1)
    }
    layer.transform = disc
    var turned = CATransform3DIdentity
    if !reduced {
      let shrunk = CGFloat(1 - 0.12 * loading)
      turned = CATransform3DScale(CATransform3DMakeRotation(CGFloat(tilt), 0, 0, 1), shrunk, shrunk, 1)
    }
    mark.transform = turned
    let homeRadius = hypot(Self.home.x, Self.home.y)
    let radius = reduced ? homeRadius : homeRadius + (Self.orbit - homeRadius) * CGFloat(loading)
    let angle = atan2(Self.home.y, Self.home.x) + CGFloat(reduced ? 0 : tilt + turn * 2 * .pi)
    dot.position = CGPoint(x: Self.disc / 2 + radius * cos(angle), y: Self.disc / 2 + radius * sin(angle))
    dot.transform = CATransform3DMakeScale(CGFloat(pop), CGFloat(pop), 1)
    dot.backgroundColor = (refreshing || loading > 0 || progress >= 1 ? accent : muted).cgColor
    dot.opacity = reduced && refreshing ? Float(1 - 0.6 * turn) : 1
    CATransaction.commit()
  }
}
