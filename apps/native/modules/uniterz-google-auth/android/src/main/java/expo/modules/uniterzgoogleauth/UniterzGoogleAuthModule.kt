package expo.modules.uniterzgoogleauth

import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class UniterzGoogleAuthModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("UniterzGoogleAuth")

    AsyncFunction("signIn") Coroutine { serverClientId: String ->
      withContext(Dispatchers.Main.immediate) {
        val activity = checkNotNull(appContext.currentActivity)
        val option = GetSignInWithGoogleOption.Builder(serverClientId).build()
        val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
        val credential = try {
          CredentialManager.create(activity).getCredential(activity, request).credential
        } catch (_: GetCredentialCancellationException) {
          return@withContext null
        }
        check(credential is CustomCredential &&
          credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL)
        GoogleIdTokenCredential.createFrom(credential.data).idToken
      }
    }

    AsyncFunction("clearSession") Coroutine { ->
      val context = checkNotNull(appContext.reactContext)
      CredentialManager.create(context).clearCredentialState(ClearCredentialStateRequest())
    }
  }
}
