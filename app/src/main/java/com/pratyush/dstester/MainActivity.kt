package com.pratyush.dstester

import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebResourceResponse
import android.webkit.WebViewClient
import android.webkit.JavascriptInterface
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.webkit.WebViewAssetLoader

class MainActivity : Activity() {
    private lateinit var web: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val pickerRequest = 4102
    private lateinit var assetLoader: WebViewAssetLoader
    private var rendererGone = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUi()

        val assetsHandler = WebViewAssetLoader.AssetsPathHandler(this)
        assetLoader = WebViewAssetLoader.Builder()
            // SharedArrayBuffer is required by EmulatorJS threaded WebAssembly.
            // These isolation headers are served for the app's local assets.
            .addPathHandler("/assets/", object : WebViewAssetLoader.PathHandler {
                override fun handle(path: String): WebResourceResponse? {
                    val response = assetsHandler.handle(path) ?: return null
                    val headers = HashMap<String, String>()
                    response.responseHeaders?.let { headers.putAll(it) }
                    headers["Cross-Origin-Opener-Policy"] = "same-origin"
                    headers["Cross-Origin-Embedder-Policy"] = "require-corp"
                    return WebResourceResponse(
                        response.mimeType,
                        response.encoding,
                        response.statusCode,
                        response.reasonPhrase,
                        headers,
                        response.data
                    )
                }
            })
            .build()

        web = WebView(this)
        web.addJavascriptInterface(object {
            @JavascriptInterface
            fun vibrate(strength: Int, durationMs: Int) {
                try {
                    val vibrator = getSystemService(VIBRATOR_SERVICE) as Vibrator
                    if (!vibrator.hasVibrator()) return
                    val amplitude = (strength.coerceIn(1, 100) * 255 / 100).coerceIn(1, 255)
                    val duration = durationMs.coerceIn(8, 35).toLong()
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vibrator.vibrate(VibrationEffect.createOneShot(duration, amplitude))
                    } else {
                        @Suppress("DEPRECATION")
                        vibrator.vibrate(duration)
                    }
                } catch (_: Exception) { }
            }
        }, "DSHaptics")
        web.setBackgroundColor(android.graphics.Color.BLACK)
        // Keep the emulator's WebGL/WebAssembly surface on the hardware renderer.
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true)
        }
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.databaseEnabled = true
        web.settings.allowFileAccess = true
        web.settings.allowContentAccess = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.javaScriptCanOpenWindowsAutomatically = false
        web.webViewClient = object : WebViewClient() {
            override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail?): Boolean {
                // A crashed WebView renderer must not take down the Android activity.
                rendererGone = true
                if (view != null) {
                    (view.parent as? android.view.ViewGroup)?.removeView(view)
                    view.destroy()
                }
                val fallback = android.widget.TextView(this@MainActivity).apply {
                    text = "The game engine stopped unexpectedly. Close and reopen DS Tester."
                    textSize = 16f
                    setTextColor(android.graphics.Color.WHITE)
                    setBackgroundColor(android.graphics.Color.BLACK)
                    gravity = android.view.Gravity.CENTER
                    setPadding(32, 32, 32, 32)
                }
                setContentView(fallback)
                return true
            }

            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?) =
                request?.url?.let { assetLoader.shouldInterceptRequest(it) }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(Intent.EXTRA_MIME_TYPES, arrayOf(
                        "application/octet-stream",
                        "application/x-nintendo-ds-rom",
                        "application/zip",
                        "application/x-7z-compressed"
                    ))
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                }
                return try { startActivityForResult(intent, pickerRequest); true } catch (error: Exception) { fileCallback?.onReceiveValue(null); fileCallback = null; false }
            }
        }
        setContentView(web)
        try {
            web.loadUrl("https://appassets.androidplatform.net/assets/player/index.html")
        } catch (error: Exception) {
            android.widget.Toast.makeText(this, "DS Tester could not start. Please reopen the app.", android.widget.Toast.LENGTH_LONG).show()
        }
    }

    @Deprecated("Required for the WebView file chooser callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != pickerRequest) return
        val picked = if (resultCode == RESULT_OK && data != null) {
            val clip = data.clipData
            if (clip != null) Array(clip.itemCount) { clip.getItemAt(it).uri }
            else data.data?.let { arrayOf(it) }
        } else null
        fileCallback?.onReceiveValue(picked)
        fileCallback = null
    }

    override fun onPause() {
        if (::web.isInitialized && !rendererGone) {
            // Ask EmulatorJS to flush battery-save data before Android backgrounds the app.
            try { web.evaluateJavascript("window.DSApp && window.DSApp.flushSaves()", null); web.onPause() } catch (_: Exception) {}
        }
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (::web.isInitialized && !rendererGone) web.onResume()
    }

    private fun hideSystemUi() {
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemUi()
    }

    override fun onDestroy() {
        if (::web.isInitialized && !rendererGone) {
            try { web.evaluateJavascript("window.DSApp && window.DSApp.flushSaves()", null); web.destroy() } catch (_: Exception) {}
        }
        super.onDestroy()
    }
}