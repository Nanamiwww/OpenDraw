package uk.ac.cam.ch.wwmm.opsin;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

import opendraw.opsin.xml.XMLStreamReader;

/** OPSIN's data files, handed over by the program instead of read from a jar. */
public class ResourceGetter {
    private static final Map<String, String> FILES = new HashMap<>();

    private final String resourcePath;

    ResourceGetter(String resourcePath) { this.resourcePath = resourcePath; }

    public static void put(String name, String text) { FILES.put(name, text); }

    String getResourcePath() { return resourcePath; }

    XMLStreamReader getXMLStreamReader(String name) throws IOException {
        String text = FILES.get(name);
        if (text == null) throw new IOException("no data file " + name);
        return new XMLStreamReader(text);
    }
}
