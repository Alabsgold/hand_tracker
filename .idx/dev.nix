{ pkgs, ... }: {
  # Use the stable-24.05 channel for Nix packages
  channel = "stable-24.05";

  # A list of packages to install from the specified channel.
  packages = [
    pkgs.nodejs_20 # Provides Node.js and npm
    # Add necessary packages for graphics and media
    pkgs.xorg.libX11
    pkgs.xorg.libXcomposite
    pkgs.xorg.libXcursor
    pkgs.xorg.libXdamage
    pkgs.xorg.libXext
    pkgs.xorg.libXfixes
    pkgs.xorg.libXi
    pkgs.xorg.libXrandr
    pkgs.xorg.libXrender
    pkgs.xorg.libXtst
    pkgs.xorg.libxcb
    pkgs.xorg.libxkbcommon
    pkgs.wayland
    pkgs.mesa
    pkgs.libglvnd
    pkgs.alsa-lib
    pkgs.at-spi2-atk
    pkgs.at-spi2-core
    pkgs.atk
    pkgs.cairo
    pkgs.cups
    pkgs.dbus
    pkgs.expat
    pkgs.fontconfig
    pkgs.freetype
    pkgs.gdk-pixbuf
    pkgs.glib
    pkgs.gtk3
    pkgs.harfbuzz
    pkgs.pango
    pkgs.nspr
    pkgs.nss
  ];

  # VS Code extensions to install from the Open VSX Registry.
  idx = {
    extensions = [
      "dbaeumer.vscode-eslint"
      "esbenp.prettier-vscode"
      "bradlc.vscode-tailwindcss"
      "ms-vscode.vscode-typescript-next"
    ];

    # Workspace lifecycle hooks.
    workspace = {
      # Runs when a workspace is first created.
      onCreate = {
        # Install project dependencies if package.json exists
        npm-install = "if [ -f package.json ]; then npm install; fi";
      };

      # Runs every time the workspace is (re)started.
      onStart = {
        # Automatically start the development server if the project is initialized.
        start-dev-server = "if [ -f package.json ]; then npm run dev; fi";
      };
    };

    # Configure a web preview for the application.
    previews = {
      enable = true;
      previews = {
        web = {
          command = ["npm" "run" "dev" "--" "--port" "$PORT" "--host" "0.0.0.0"];
          manager = "web";
        };
      };
    };
  };
}
