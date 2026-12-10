package expo.modules.mccwebviewguard

import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Switches downloading off in a WebView.
 *
 * An Android WebView does not download anything by itself: it hands every download to a listener
 * the app registers, and with no listener the download is dropped. react-native-webview always
 * registers one (it passes the file to the phone's download manager) and has no setting to leave
 * it out. A page can start a download without any navigation the app is asked about, so the
 * document reader cannot stop one by refusing addresses (Google Slides' preview has "Download as
 * PDF" in its own menu). This removes the listener, which is the one thing that does stop it.
 *
 * The document reader calls it before it gives its WebView the document's address, and shows
 * nothing if the answer is not "one WebView, guarded" (features/documents/document-reader.tsx,
 * docs/adr/0018-documents-from-drive.md).
 */
class WebViewGuardModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MccWebViewGuard")

    // The view is given as its React tag. Answers with how many WebViews were found at or under
    // it and had their download listener removed.
    AsyncFunction("blockDownloads") { view: View ->
      blockIn(view)
    }.runOnQueue(Queues.MAIN)
  }

  private fun blockIn(view: View): Int {
    if (view is WebView) {
      view.setDownloadListener(null)
      return 1
    }
    if (view !is ViewGroup) return 0
    var guarded = 0
    for (index in 0 until view.childCount) {
      guarded += blockIn(view.getChildAt(index))
    }
    return guarded
  }
}
