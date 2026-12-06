package lab.parkour.trace;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.util.math.Vec3d;
import org.lwjgl.glfw.GLFW;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;

/**
 * Client-only trace recorder for the parkour-lab 1.18.1 validation protocol.
 *
 * NOT built or run by the repository. This is a reference implementation of the format described in
 * docs/validation/harness/README.md. It must not alter movement: it only reads player state and key
 * bindings after each client tick.
 *
 * Output: parkour-trace.jsonl in the working directory (override with -Dparkour.out=...).
 * Toggle: F8. Scenario: -Dparkour.scenario=flat, params: -Dparkour.params={"gap":4}.
 */
public final class ParkourTraceRecorder implements ClientModInitializer {
    private static final String FORMAT = "parkour-trace-1";
    private static final String MOD_VERSION = "1.0.0";

    private static KeyBinding toggle;
    private BufferedWriter out;
    private int tick;
    private int sinceFlush;

    @Override
    public void onInitializeClient() {
        toggle = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.parkour-trace.toggle", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_F8, "category.parkour-trace"));
        ClientTickEvents.END_CLIENT_TICK.register(this::onEndTick);
    }

    private void onEndTick(MinecraftClient client) {
        while (toggle.wasPressed()) {
            if (out == null) start(client);
            else stop();
        }
        if (out == null || client.player == null || client.world == null) return;
        try {
            record(client.player);
            // Flush often so a crash or a force-quit keeps the run. 20 lines/s is cheap.
            if (++sinceFlush >= 20) {
                out.flush();
                sinceFlush = 0;
            }
        } catch (IOException e) {
            System.err.println("[parkour-trace] write failed: " + e.getMessage());
            stop();
        }
    }

    private void start(MinecraftClient client) {
        if (client.player == null) {
            System.err.println("[parkour-trace] cannot start without a player");
            return;
        }
        Path path = Paths.get(System.getProperty("parkour.out", "parkour-trace.jsonl"));
        try {
            out = Files.newBufferedWriter(path, StandardCharsets.UTF_8,
                    StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING, StandardOpenOption.WRITE);
            tick = 0;
            sinceFlush = 0;
            String scenario = System.getProperty("parkour.scenario", "");
            String params = System.getProperty("parkour.params", "{}");
            out.write("{\"type\":\"meta\",\"format\":\"" + FORMAT + "\""
                    + ",\"mcVersion\":\"1.18.1\",\"modVersion\":\"parkour-trace-recorder " + MOD_VERSION + "\""
                    + ",\"scenario\":" + json(scenario)
                    + ",\"scenarioParams\":" + params
                    + ",\"yawConvention\":\"minecraft\",\"yawUnits\":\"deg\"}");
            out.newLine();
            record(client.player);
            System.out.println("[parkour-trace] recording " + path.toAbsolutePath() + " scenario=" + scenario);
        } catch (IOException e) {
            System.err.println("[parkour-trace] cannot open " + path + ": " + e.getMessage());
            out = null;
        }
    }

    private void stop() {
        if (out == null) return;
        try {
            out.flush();
            out.close();
            System.out.println("[parkour-trace] stopped after " + tick + " ticks");
        } catch (IOException e) {
            System.err.println("[parkour-trace] close failed: " + e.getMessage());
        } finally {
            out = null;
        }
    }

    private void record(ClientPlayerEntity p) throws IOException {
        Vec3d v = p.getVelocity();
        MinecraftClient client = MinecraftClient.getInstance();
        out.write("{\"type\":\"tick\",\"tick\":" + tick
                + ",\"x\":" + num(p.getX()) + ",\"y\":" + num(p.getY()) + ",\"z\":" + num(p.getZ())
                + ",\"vx\":" + num(v.x) + ",\"vy\":" + num(v.y) + ",\"vz\":" + num(v.z)
                + ",\"yaw\":" + num(p.getYaw()) + ",\"pitch\":" + num(p.getPitch())
                + ",\"onGround\":" + p.isOnGround()
                + ",\"sprint\":" + p.isSprinting()
                + ",\"sneak\":" + p.isSneaking()
                + ",\"keys\":{\"forward\":" + pressed(client.options.keyForward)
                + ",\"back\":" + pressed(client.options.keyBack)
                + ",\"left\":" + pressed(client.options.keyLeft)
                + ",\"right\":" + pressed(client.options.keyRight)
                + ",\"jump\":" + pressed(client.options.keyJump)
                + ",\"sneak\":" + pressed(client.options.keySneak)
                + ",\"sprint\":" + pressed(client.options.keySprint)
                + "}}");
        out.newLine();
        tick++;
    }

    private static boolean pressed(KeyBinding key) {
        return key.isPressed();
    }

    private static String num(double d) {
        if (!Double.isFinite(d)) return "0";
        return Double.toString(d);
    }

    private static String json(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> b.append("\\\"");
                case '\\' -> b.append("\\\\");
                case '\n' -> b.append("\\n");
                case '\r' -> b.append("\\r");
                case '\t' -> b.append("\\t");
                default -> b.append(c);
            }
        }
        return b.append('"').toString();
    }
}
