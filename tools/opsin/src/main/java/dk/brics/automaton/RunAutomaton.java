package dk.brics.automaton;

/**
 * The finished automata of OPSIN, read only. The published class holds a full
 * table (18 MB for the grammar of names); of its entries 94 % are empty, so
 * this one keeps the others, sorted, for each state.
 */
public final class RunAutomaton {
    private final int initial;
    private final boolean[] accept;
    private final char[] points;
    /** Entries first[s] … first[s + 1] belong to state s. */
    private final int[] first;
    /** Index of the interval (see points) and the state it leads to. */
    private final short[] symbol;
    private final short[] target;

    /** The row of one state written out, for callers that go through it. */
    private final int[] row;
    private int rowState = -1;

    public RunAutomaton(int initial, boolean[] accept, char[] points, int[] first, short[] symbol, short[] target) {
        this.initial = initial;
        this.accept = accept;
        this.points = points;
        this.first = first;
        this.symbol = symbol;
        this.target = target;
        this.row = new int[points.length];
    }

    public int getSize() { return accept.length; }

    public boolean isAccept(int state) { return accept[state]; }

    public int getInitialState() { return initial; }

    public char[] getCharIntervals() { return points.clone(); }

    private int interval(char c) {
        int a = 0;
        int b = points.length;
        while (b - a > 1) {
            int d = (a + b) >>> 1;
            if (points[d] > c) b = d;
            else a = d;
        }
        return a;
    }

    public int step(int state, char c) {
        if (state != rowState) {
            for (int i = 0; i < row.length; i++) row[i] = -1;
            for (int i = first[state]; i < first[state + 1]; i++) row[symbol[i]] = target[i] & 0xffff;
            rowState = state;
        }
        return row[interval(c)];
    }

    /** Length of the longest accepted run from offset, -1 without one. */
    public int run(String s, int offset) {
        int p = initial;
        int max = accept[p] ? 0 : -1;
        for (int at = offset; at < s.length(); at++) {
            int wanted = interval(s.charAt(at));
            int a = first[p];
            int b = first[p + 1] - 1;
            int next = -1;
            while (a <= b) {
                int d = (a + b) >>> 1;
                if (symbol[d] == wanted) { next = target[d] & 0xffff; break; }
                if (symbol[d] < wanted) a = d + 1;
                else b = d - 1;
            }
            if (next < 0) break;
            p = next;
            if (accept[p]) max = at - offset + 1;
        }
        return max;
    }
}
