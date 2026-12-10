package expo.modules.mccpinchcatcher

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * A view that takes a two-finger touch away from what is inside it: the video player's frame,
 * so that a pinch on the video zooms it (PinchCatcherView).
 */
class PinchCatcherModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MccPinchCatcher")

    View(PinchCatcherView::class) {
      Events("onCaughtChange")
    }
  }
}
