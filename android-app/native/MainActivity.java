package cm.iaeb.rendementinterne;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SaveDownloadPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
