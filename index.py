import sys, json, time, signal

running = True

def stop_handler(signum, frame):
    global running
    print("🟥 Python received stop signal")
    running = False

signal.signal(signal.SIGTERM, stop_handler)

data = json.loads(sys.argv[1])
print("🐍 AI started with:", data)

frame = 0
while running:
    frame += 1
    print(f"Detect frame {frame} for video: {data['videoUrl']}")
    time.sleep(0.5)

print("🟨 AI stopped safely")
