import * as vscode from "vscode";
import { MommyController } from "./controller";

let controller: MommyController | undefined;

export function activate(context: vscode.ExtensionContext): void {
  controller = new MommyController(context);
  context.subscriptions.push(controller);
}

export function deactivate(): void {
  controller?.dispose();
  controller = undefined;
}
