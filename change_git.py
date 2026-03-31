import subprocess
import sys

# Define profiles
PROFILES = {
    "work": {
        "name": "Sujith K",
        "email": "sujith.k@apex.com"
    },
    "personal": {
        "name": "Sujith K",
        "email": "sujith29kp@gmail.com"
    }
}

def run_git_command(command):
    try:
        subprocess.run(command, check=True)
    except subprocess.CalledProcessError as e:
        print(f"Error: {e}")
        sys.exit(1)

def set_git_config(name, email):
    run_git_command(["git", "config", "--global", "user.name", name])
    run_git_command(["git", "config", "--global", "user.email", email])
    print(f"Switched to: {name} <{email}>")

def main():
    if len(sys.argv) != 2 or sys.argv[1] not in PROFILES:
        print("Usage: python switch_git.py [work|personal]")
        sys.exit(1)

    profile = PROFILES[sys.argv[1]]
    set_git_config(profile["name"], profile["email"])

if __name__ == "__main__":
    main()