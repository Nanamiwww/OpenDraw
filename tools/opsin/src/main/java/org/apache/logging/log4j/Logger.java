package org.apache.logging.log4j;

/** OPSIN's messages for developers; not kept in this build. */
public final class Logger {
    public boolean isDebugEnabled() { return false; }
    public boolean isTraceEnabled() { return false; }
    public void trace(Object message) { }
    public void debug(Object message) { }
    public void debug(Object message, Throwable error) { }
    public void info(Object message) { }
    public void warn(Object message) { }
    public void warn(Object message, Throwable error) { }
    public void error(Object message) { }
    public void error(Object message, Throwable error) { }
}
