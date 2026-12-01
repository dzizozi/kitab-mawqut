from pathlib import Path
import os, shutil, subprocess, tempfile
# Exercises the production Java plugin with a deterministic HTTP stream and minimal bridge stubs.
# Run with Python 3 and a JDK on PATH (or set JAVA_HOME).
root = Path(__file__).resolve().parents[1] / 'android-app/android/app/src/main/java'
def java_tool(name):
    if os.environ.get('JAVA_HOME'):
        return str(Path(os.environ['JAVA_HOME']) / 'bin' / (name + ('.exe' if os.name == 'nt' else '')))
    return shutil.which(name) or name
stubs={
 'android/os/StatFs': 'package android.os; public class StatFs { public StatFs(String p) {} public long getAvailableBytes(){return 1000000000L;} public long getTotalBytes(){return 1000000000L;} }',
 'com/getcapacitor/annotation/CapacitorPlugin':'package com.getcapacitor.annotation; public @interface CapacitorPlugin {String name();}',
 'com/getcapacitor/PluginMethod':'package com.getcapacitor; public @interface PluginMethod {}',
 'com/getcapacitor/JSObject':'package com.getcapacitor; public class JSObject extends java.util.HashMap<String,Object> {}',
 'com/getcapacitor/JSArray':'package com.getcapacitor; public class JSArray extends java.util.ArrayList<Object> {public void put(Object a){add(a);}}',
 'com/getcapacitor/Plugin':'package com.getcapacitor; public class Plugin {public Plugin getContext(){return this;} public java.io.File getFilesDir(){return new java.io.File(System.getProperty("sandbox"));} public void notifyListeners(String e, JSObject o){} }',
 'com/getcapacitor/PluginCall':'package com.getcapacitor; public class PluginCall { public final java.util.Map<String,String> args = new java.util.HashMap<>(); public String getString(String k){return args.get(k);} public final java.util.concurrent.CompletableFuture<JSObject> result=new java.util.concurrent.CompletableFuture<>(); public void resolve(JSObject x){result.complete(x);} public void reject(String x){result.completeExceptionally(new RuntimeException(x));} public Long getLong(String k){return null;} public Integer getInt(String k){return args.containsKey(k)?Integer.valueOf(args.get(k)):null;} }',
 'Test':'''import java.io.*; import java.net.*; import java.nio.file.*; import java.util.concurrent.*; import java.util.concurrent.atomic.*;
import com.getcapacitor.*; import io.github.dzizozi.alkitab.*;
public class Test {
 static byte[] DATA = {0,0,0,16,'f','t','y','p','i','s','o','m',0,0,0,0};
 static AtomicInteger requests = new AtomicInteger();
 static PluginCall req(String path, String name){ PluginCall c=new PluginCall(); c.args.put("url","https://fixture.invalid/"+path); c.args.put("name",name); c.args.put("bytes","16");return c; }
 public static void main(String[] args) throws Exception {
  URL.setURLStreamHandlerFactory(p -> new URLStreamHandler(){ protected URLConnection openConnection(URL u){return new HttpURLConnection(u){
   public void connect(){} public void disconnect(){} public boolean usingProxy(){return false;}
   public int getResponseCode(){return u.getPath().equals("/retry") && requests.getAndIncrement()==0 ? 503:200;}
   public int getContentLength(){return -1;} public long getContentLengthLong(){return -1;}
   public InputStream getInputStream(){return new ByteArrayInputStream(u.getPath().equals("/truncated")?java.util.Arrays.copyOf(DATA,12):DATA);}
  };}});
  AdhanMediaPlugin plugin=new AdhanMediaPlugin(){ public void notifyListeners(String e, JSObject o){list(new PluginCall());} };
  Path dir=Path.of(System.getProperty("sandbox"),"adhan");
  Files.createDirectories(dir); Path pending=dir.resolve("active.mp4.part"); Files.write(pending,DATA);
  PluginCall scan=new PluginCall(); plugin.list(scan);
  if (!Files.exists(pending)) throw new AssertionError("list deleted an active temporary file");
  if (!((java.util.List<?>)scan.result.get().get("files")).isEmpty())throw new AssertionError("partial file was listed");
  Files.delete(pending);
  PluginCall a=req("valid","race.mp4"); plugin.download(a); a.result.get(8,TimeUnit.SECONDS);
  if (!java.util.Arrays.equals(Files.readAllBytes(dir.resolve("race.mp4")),DATA)) throw new AssertionError("file lost while list runs");
  PluginCall b=req("retry","retry.mp4");plugin.download(b);b.result.get(8,TimeUnit.SECONDS);
  if(requests.get()!=2)throw new AssertionError("503 not retried exactly once");
  PluginCall c=req("truncated","race.mp4");plugin.download(c);try {c.result.get(8,TimeUnit.SECONDS);throw new AssertionError("truncated body accepted");}catch(ExecutionException expected){}
  if (!java.util.Arrays.equals(Files.readAllBytes(dir.resolve("race.mp4")),DATA)) throw new AssertionError("previous file lost");
  try(var files=Files.list(dir)){if(files.anyMatch(x->x.toString().endsWith(".part")))throw new AssertionError("temp file leaked");}
  System.out.println("PASS: list during transfer, HTTP 503 retry, truncated response, existing file preserved");
 }
}'''}
with tempfile.TemporaryDirectory() as tmp:
 p=Path(tmp); files=[]
 for n,s in stubs.items():
  f=p/(n+'.java');f.parent.mkdir(parents=True,exist_ok=True);f.write_text(s,encoding='utf-8');files.append(str(f))
 out=p/'classes';out.mkdir();d=p/'files';d.mkdir()
 subprocess.run([java_tool('javac'),'-encoding','UTF-8','-d',str(out),*files,str(root/'io/github/dzizozi/alkitab/AdhanMediaPlugin.java')],check=True)
 subprocess.run([java_tool('java'),'-Dsandbox='+str(d),'-cp',str(out),'Test'],check=True,timeout=25)
