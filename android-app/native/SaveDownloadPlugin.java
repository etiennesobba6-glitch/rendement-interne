package cm.iaeb.rendementinterne;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/** Enregistre un fichier dans « Téléchargements » sans aucune permission de stockage (Android 10+). */
@CapacitorPlugin(name = "SaveDownload")
public class SaveDownloadPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name");
        String data = call.getString("data");
        String mime = call.getString("mime", "application/octet-stream");
        if (name == null || data == null) { call.reject("parametres manquants"); return; }
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            String finalName = name;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver cr = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) { call.reject("creation impossible"); return; }
                OutputStream os = cr.openOutputStream(uri);
                try { os.write(bytes); os.flush(); } finally { os.close(); }
                Cursor c = cr.query(uri, new String[]{MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null);
                if (c != null) { try { if (c.moveToFirst()) finalName = c.getString(0); } finally { c.close(); } }
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                dir.mkdirs();
                File f = new File(dir, name);
                int n = 1;
                while (f.exists()) {
                    int p = name.lastIndexOf('.');
                    String nn = p > 0 ? name.substring(0, p) + " (" + n + ")" + name.substring(p) : name + " (" + n + ")";
                    f = new File(dir, nn); n++;
                }
                FileOutputStream fo = new FileOutputStream(f);
                try { fo.write(bytes); fo.flush(); } finally { fo.close(); }
                finalName = f.getName();
            }
            JSObject r = new JSObject();
            r.put("name", finalName);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Echec : " + e.getMessage());
        }
    }
}
