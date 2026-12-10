package expo.modules.mccpinchcatcher

import android.annotation.SuppressLint
import android.content.Context
import android.view.MotionEvent
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/**
 * Takes a touch away from the views inside it the moment a second finger lands.
 *
 * The video is a web page (YouTube's player in a WebView), and a web page keeps every touch that
 * starts on it: its own buttons and time bar need them. The app can still see those touches
 * (React Native tells its JavaScript about every touch, whoever has it), but it cannot stop the
 * page acting on them, so a pinch that began on the video would zoom the picture and press
 * YouTube's buttons at once.
 *
 * This view sits between the two. One finger passes through untouched. When a second finger
 * lands, Android is told this view wants the touch: the page is sent "cancelled", as when a list
 * starts to scroll under a finger, and hears nothing more until every finger has lifted. The app
 * is told the touch is now its own (`onCaughtChange`), and its pinch code does the zooming
 * (features/player/components/zoom-surface.tsx). Nothing is measured or drawn here.
 */
@SuppressLint("ViewConstructor")
class PinchCatcherView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onCaughtChange by EventDispatcher()

  // True from the second finger landing until the last finger lifts.
  private var caught = false

  // What the app was last told. Kept apart from `caught`, so that a touch whose end was never
  // seen (the screen was taken away under the fingers) is still reported as over, at the next
  // touch, and the app is never left believing it holds one.
  private var told = false

  private fun tell() {
    if (told == caught) return
    told = caught
    onCaughtChange(mapOf("caught" to caught))
  }

  // A view inside may ask not to be interrupted (a WebView does while its page scrolls). The
  // request is passed up, so the screen around the video does not interrupt it either, but it is
  // not kept here: a second finger interrupts the page all the same.
  override fun requestDisallowInterceptTouchEvent(disallowIntercept: Boolean) {
    parent?.requestDisallowInterceptTouchEvent(disallowIntercept)
  }

  // Asked about every event while a view inside has the touch. Saying yes sends that view
  // "cancelled", and the rest of the touch comes to onTouchEvent below.
  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      // A new touch: nothing is held over from the last one.
      MotionEvent.ACTION_DOWN -> caught = false
      MotionEvent.ACTION_POINTER_DOWN -> caught = true
    }
    tell()
    return caught
  }

  // A touch this view took is kept until it is over, so the finger still down after a pinch
  // does not land on the page as a new press.
  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    val mine = caught
    when (event.actionMasked) {
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> caught = false
    }
    tell()
    return mine
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    // No event from here: the view may be on its way out. The next touch tells the app.
    caught = false
  }
}
