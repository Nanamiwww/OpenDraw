package opendraw.opsin.xml;

import java.util.ArrayList;
import java.util.List;

/**
 * The part of the StAX reader that OPSIN uses, for OPSIN's own data files:
 * elements, attributes, text, the five predefined entities and character
 * references. No namespaces, CDATA sections or document type definitions
 * (comments and the DOCTYPE line are passed over).
 */
public final class XMLStreamReader implements XMLStreamConstants {
    private final String text;
    private int at;
    private final List<String> open = new ArrayList<>();
    private final List<String> names = new ArrayList<>();
    private final List<String> values = new ArrayList<>();
    private String name;
    private String characters;
    private boolean closing;
    private boolean ended;

    public XMLStreamReader(String text) { this.text = text; }

    public boolean hasNext() { return !ended; }

    public int next() throws XMLStreamException {
        if (closing) return close(name);
        while (at < text.length()) {
            if (text.charAt(at) != '<') {
                int end = text.indexOf('<', at);
                if (end < 0) end = text.length();
                characters = decode(text.substring(at, end));
                at = end;
                return CHARACTERS;
            }
            if (text.startsWith("<!--", at)) { skip("-->"); continue; }
            if (text.startsWith("<?", at) || text.startsWith("<!", at)) { skip(">"); continue; }
            if (text.startsWith("</", at)) {
                int end = find(">");
                String closed = text.substring(at + 2, end).trim();
                at = end + 1;
                return close(closed);
            }
            return start();
        }
        if (!open.isEmpty()) throw new XMLStreamException("element not closed: " + open.get(open.size() - 1));
        ended = true;
        return END_DOCUMENT;
    }

    private int start() throws XMLStreamException {
        int p = at + 1;
        int from = p;
        while (p < text.length() && !space(text.charAt(p)) && text.charAt(p) != '>' && text.charAt(p) != '/') p++;
        name = text.substring(from, p);
        names.clear();
        values.clear();
        while (true) {
            while (p < text.length() && space(text.charAt(p))) p++;
            if (p >= text.length()) throw new XMLStreamException("element not complete: " + name);
            char c = text.charAt(p);
            if (c == '>') { at = p + 1; break; }
            if (c == '/') { at = p + 2; closing = true; break; }
            int equal = text.indexOf('=', p);
            if (equal < 0) throw new XMLStreamException("attribute without value in " + name);
            int quote = equal + 1;
            while (quote < text.length() && space(text.charAt(quote))) quote++;
            int end = quote < text.length() ? text.indexOf(text.charAt(quote), quote + 1) : -1;
            if (end < 0) throw new XMLStreamException("attribute not complete in " + name);
            names.add(text.substring(p, equal).trim());
            values.add(decode(text.substring(quote + 1, end)));
            p = end + 1;
        }
        open.add(name);
        return START_ELEMENT;
    }

    private int close(String closed) throws XMLStreamException {
        closing = false;
        if (open.isEmpty() || !open.remove(open.size() - 1).equals(closed)) throw new XMLStreamException("element closed out of turn: " + closed);
        name = closed;
        return END_ELEMENT;
    }

    private int find(String mark) throws XMLStreamException {
        int end = text.indexOf(mark, at);
        if (end < 0) throw new XMLStreamException(mark + " missing");
        return end;
    }

    private void skip(String mark) throws XMLStreamException { at = find(mark) + mark.length(); }

    private static boolean space(char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r'; }

    private static String decode(String s) throws XMLStreamException {
        int amp = s.indexOf('&');
        if (amp < 0) return s;
        StringBuilder out = new StringBuilder();
        int from = 0;
        while (amp >= 0) {
            int end = s.indexOf(';', amp);
            if (end < 0) throw new XMLStreamException("entity not complete");
            out.append(s, from, amp);
            String entity = s.substring(amp + 1, end);
            switch (entity) {
                case "lt": out.append('<'); break;
                case "gt": out.append('>'); break;
                case "amp": out.append('&'); break;
                case "quot": out.append('"'); break;
                case "apos": out.append('\''); break;
                default:
                    if (!entity.startsWith("#")) throw new XMLStreamException("unknown entity " + entity);
                    out.appendCodePoint(entity.startsWith("#x") ? Integer.parseInt(entity.substring(2), 16) : Integer.parseInt(entity.substring(1)));
            }
            from = end + 1;
            amp = s.indexOf('&', from);
        }
        return out.append(s, from, s.length()).toString();
    }

    public String getLocalName() { return name; }

    public int getAttributeCount() { return names.size(); }

    public String getAttributeLocalName(int i) { return names.get(i); }

    public String getAttributeValue(int i) { return values.get(i); }

    public String getAttributeValue(String namespace, String local) {
        int i = names.indexOf(local);
        return i < 0 ? null : values.get(i);
    }

    public String getElementText() throws XMLStreamException {
        StringBuilder out = new StringBuilder();
        while (true) {
            switch (next()) {
                case CHARACTERS: out.append(characters); break;
                case END_ELEMENT: return out.toString();
                default: throw new XMLStreamException("text expected in " + name);
            }
        }
    }

    public void close() throws XMLStreamException { }
}
