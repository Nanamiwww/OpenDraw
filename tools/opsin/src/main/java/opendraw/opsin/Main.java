package opendraw.opsin;

import dk.brics.automaton.RunAutomaton;
import org.teavm.jso.JSBody;
import org.teavm.jso.JSExport;
import org.teavm.jso.JSObject;
import org.teavm.jso.typedarrays.Int8Array;
import uk.ac.cam.ch.wwmm.opsin.AutomatonInitialiser;
import uk.ac.cam.ch.wwmm.opsin.NameToStructure;
import uk.ac.cam.ch.wwmm.opsin.NameToStructureConfig;
import uk.ac.cam.ch.wwmm.opsin.OpsinResult;
import uk.ac.cam.ch.wwmm.opsin.ResourceGetter;
import uk.ac.cam.ch.wwmm.opsin.SmilesOptions;

/** What the module opsin.js offers (called by frontend/dist/js/opsin.js). */
public final class Main {
    private Main() { }

    public static void main(String[] args) { }

    /** A data file of OPSIN. */
    @JSExport
    public static void file(String name, String text) { ResourceGetter.put(name, text); }

    /**
     * An automaton. points: first character of each interval; counts, symbols,
     * low and high: entries of each state, their intervals (the first as it
     * is, the following as distance) and the two bytes of the state each one
     * leads to; accepted: numbers of the accepting states.
     */
    @JSExport
    public static void automaton(String name, String hash, int initial, String points, int[] accepted, Int8Array counts, Int8Array symbols, Int8Array low, Int8Array high) {
        int states = counts.getLength();
        int[] first = new int[states + 1];
        short[] symbol = new short[symbols.getLength()];
        short[] target = new short[symbols.getLength()];
        int at = 0;
        for (int s = 0; s < states; s++) {
            first[s] = at;
            int n = counts.get(s) & 0xff;
            int last = 0;
            for (int i = 0; i < n; i++, at++) {
                last += symbols.get(at) & 0xff;
                symbol[at] = (short) last;
                target[at] = (short) ((low.get(at) & 0xff) | (high.get(at) & 0xff) << 8);
            }
        }
        first[states] = at;
        boolean[] accept = new boolean[states];
        for (int s : accepted) accept[s] = true;
        AutomatonInitialiser.put(name, hash, new RunAutomaton(initial, accept, points.toCharArray(), first, symbol, target));
    }

    /** Reads the data; the first name would do it otherwise. */
    @JSExport
    public static void prepare() { NameToStructure.getInstance(); }

    /**
     * { status: SUCCESS, WARNING or FAILURE, smiles, message } of a name. The
     * SMILES is followed by |...| with the stereo groups of rac- and rel- names.
     */
    @JSExport
    public static JSObject structure(String name) {
        NameToStructureConfig config = new NameToStructureConfig();
        config.setAllowRadicals(true); // nitroxides and the like are named as substituents
        OpsinResult result = NameToStructure.getInstance().parseChemicalName(name, config);
        String smiles = result.getSmiles(SmilesOptions.CXSMILES_ENHANCED_STEREO);
        return answer(result.getStatus().name(), smiles == null ? "" : smiles, result.getMessage());
    }

    @JSBody(params = { "status", "smiles", "message" }, script = "return { status: status, smiles: smiles, message: message };")
    private static native JSObject answer(String status, String smiles, String message);
}
