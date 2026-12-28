import dk.brics.automaton.RunAutomaton;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.TreeSet;
import java.util.jar.JarEntry;
import java.util.jar.JarFile;
import java.util.zip.Deflater;
import java.util.zip.DeflaterOutputStream;

/**
 * Packs the data files of OPSIN into one file for the browser.
 * usage: java -cp automaton.jar Pack.java opsin-core.jar opsin.dat
 *
 * Raw deflate of: length of the index (4 bytes, big endian), the index (JSON),
 * then the bytes of the automata in the order of the index, for each one the
 * four columns that opendraw.opsin.Main.automaton describes. Comments and the
 * white space between elements are left out of the XML files. The automata for
 * reading names backwards (only for detailed error messages) are left out.
 */
public class Pack {
    private static final String ROOT = "uk/ac/cam/ch/wwmm/opsin/resources/";

    public static void main(String[] args) throws IOException {
        StringBuilder files = new StringBuilder();
        StringBuilder tables = new StringBuilder();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (JarFile jar = new JarFile(args[0])) {
            TreeSet<String> names = new TreeSet<>();
            for (Enumeration<JarEntry> e = jar.entries(); e.hasMoreElements();) names.add(e.nextElement().getName());
            for (String entry : names) {
                if (!entry.startsWith(ROOT)) continue;
                String name = entry.substring(ROOT.length());
                if (name.endsWith(".xml")) {
                    String text = new String(read(jar, entry), StandardCharsets.UTF_8);
                    text = text.replaceAll("(?s)<!--.*?-->", "").replaceAll("(?s)<!DOCTYPE.*?>|<\\?.*?\\?>", "").replaceAll(">\\s+<", "><").trim();
                    files.append(files.length() > 0 ? "," : "").append(quote(name)).append(':').append(quote(text));
                } else if (name.endsWith("SerialisedAutomaton.aut") && !name.contains("_reversed_")) {
                    String stem = entry.substring(0, entry.length() - "SerialisedAutomaton.aut".length());
                    String hash = new String(read(jar, stem + "RegexHash.txt"), StandardCharsets.UTF_8).trim();
                    RunAutomaton a;
                    try (InputStream in = new BufferedInputStream(jar.getInputStream(jar.getJarEntry(entry)))) { a = RunAutomaton.load(in); }
                    catch (ClassNotFoundException x) { throw new IOException(x); }
                    tables.append(tables.length() > 0 ? "," : "").append(table(stem.substring((ROOT + "serialisedAutomata/").length()), hash, a, bytes));
                }
            }
        }
        byte[] index = ("{\"files\":{" + files + "},\"automata\":[" + tables + "]}").getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream packed = new ByteArrayOutputStream();
        try (DataOutputStream out = new DataOutputStream(new DeflaterOutputStream(packed, new Deflater(9, true)))) {
            out.writeInt(index.length);
            out.write(index);
            bytes.writeTo(out);
        }
        Files.write(Path.of(args[1]), packed.toByteArray());
        System.out.println(args[1] + ": " + packed.size() + " bytes, " + (4 + index.length + bytes.size()) + " unpacked");
    }

    private static String table(String name, String hash, RunAutomaton a, ByteArrayOutputStream bytes) throws IOException {
        char[] points = a.getCharIntervals();
        int states = a.getSize();
        if (states > 65535 || points.length > 255) throw new IOException("automaton too large: " + name);
        ByteArrayOutputStream counts = new ByteArrayOutputStream();
        ByteArrayOutputStream symbols = new ByteArrayOutputStream();
        ByteArrayOutputStream low = new ByteArrayOutputStream();
        ByteArrayOutputStream high = new ByteArrayOutputStream();
        List<String> accepted = new ArrayList<>();
        for (int s = 0; s < states; s++) {
            int n = 0;
            int last = 0;
            for (int i = 0; i < points.length; i++) {
                int to = a.step(s, points[i]);
                if (to < 0) continue;
                symbols.write(i - last);
                low.write(to);
                high.write(to >> 8);
                last = i;
                n++;
            }
            counts.write(n);
            if (a.isAccept(s)) accepted.add(Integer.toString(s));
        }
        for (ByteArrayOutputStream part : List.of(counts, symbols, low, high)) part.writeTo(bytes);
        return "{\"name\":" + quote(name) + ",\"hash\":" + quote(hash) + ",\"initial\":" + a.getInitialState() + ",\"points\":" + quote(new String(points))
            + ",\"accept\":[" + String.join(",", accepted) + "],\"states\":" + states + ",\"entries\":" + symbols.size() + "}";
    }

    private static byte[] read(JarFile jar, String name) throws IOException {
        JarEntry entry = jar.getJarEntry(name);
        if (entry == null) throw new IOException("not in the jar: " + name);
        try (InputStream in = jar.getInputStream(entry)) { return in.readAllBytes(); }
    }

    private static String quote(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') out.append('\\').append(c);
            else if (c < 32 || c >= 0xd800 && c < 0xe000 || c >= 0xfffe || c == 0x2028 || c == 0x2029) out.append(String.format("\\u%04x", (int) c));
            else out.append(c);
        }
        return out.append('"').toString();
    }
}
