import { spawn, type ChildProcess } from "node:child_process";

interface PlayerCommand {
  command: string;
  args: string[];
}

export class Player {
  private child: ChildProcess | undefined;
  private stopped = false;

  private commandsFor(file: string): PlayerCommand[] {
    if (process.platform === "win32") {
      const escaped = file.replace(/'/g, "''");
      const script = [
        "$ErrorActionPreference='Stop'",
        `$player = New-Object System.Media.SoundPlayer '${escaped}'`,
        "$player.PlaySync()",
      ].join("; ");
      return [
        {
          command: "powershell.exe",
          args: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script],
        },
      ];
    }

    if (process.platform === "darwin") {
      return [{ command: "afplay", args: [file] }];
    }

    return [
      { command: "paplay", args: [file] },
      { command: "aplay", args: ["-q", file] },
      { command: "ffplay", args: ["-nodisp", "-autoexit", "-loglevel", "error", file] },
    ];
  }

  async play(file: string): Promise<void> {
    this.stop();
    this.stopped = false;

    let lastError: Error | undefined;
    for (const candidate of this.commandsFor(file)) {
      try {
        await this.run(candidate);
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (this.stopped) throw new Error("Playback stopped.");
      }
    }
    throw lastError ?? new Error("No audio player available.");
  }

  private run(candidate: PlayerCommand): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const child = spawn(candidate.command, candidate.args, {
        windowsHide: true,
        stdio: "ignore",
      });
      this.child = child;

      child.on("error", (error) => {
        this.child = undefined;
        reject(error);
      });
      child.on("exit", (code) => {
        this.child = undefined;
        if (this.stopped) resolve();
        else if (code === 0) resolve();
        else reject(new Error(`${candidate.command} exited with ${code}`));
      });
    });
  }

  stop(): void {
    this.stopped = true;
    this.child?.kill();
    this.child = undefined;
  }
}
