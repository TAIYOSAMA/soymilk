{
  description = "soymilk: English reading app";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { nixpkgs, ... }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forAll = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in {
      devShells = forAll (pkgs: {
        default = pkgs.mkShell {
          packages = [
            pkgs.nodejs_24
            pkgs.sqlite      # DB の中身を見る用 (sqlite3 コマンド)
            pkgs.python3     # better-sqlite3 をビルドするとき用
          ];
        };
      });
    };
}
