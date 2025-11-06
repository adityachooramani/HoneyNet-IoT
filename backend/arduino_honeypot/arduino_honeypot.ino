// arduino_honeypot.ino
// Listens on Serial at 115200
// Commands:
//  'A' or "A\n" -> attack detected: blink red LED + buzz for 1s
//  'S' or "S\n" -> safe: turn green LED ON, red off
//  'T' -> test: a quick beep

const int PIN_RED = 8;
const int PIN_GREEN = 9;
const int PIN_BUZZER = 10;

unsigned long buzzDuration = 1000; // ms
unsigned long blinkInterval = 120; // ms

void setup() {
  pinMode(PIN_RED, OUTPUT);
  pinMode(PIN_GREEN, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_RED, LOW);
  digitalWrite(PIN_GREEN, HIGH); // default SAFE (green ON)
  Serial.begin(115200);
  // Give serial a moment
  delay(200);
  Serial.println("Arduino Honeypot ready");
}

void loop() {
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n'); // read a line
    cmd.trim();
    if (cmd.length() == 0) continue;

    char c = cmd.charAt(0);
    if (c == 'A') {
      handleAttack();
    } else if (c == 'S') {
      handleSafe();
    } else if (c == 'T') {
      handleTest();
    } else {
      // maybe single char without newline
      c = cmd.charAt(0);
      if (c == 'A') handleAttack();
      else if (c == 'S') handleSafe();
      else if (c == 'T') handleTest();
    }
  }
}

// trigger the red LED blinking and buzzer for buzzDuration ms
void handleAttack() {
  unsigned long start = millis();
  digitalWrite(PIN_GREEN, LOW); // turn off green
  // blink red while buzzing
  while (millis() - start < buzzDuration) {
    digitalWrite(PIN_RED, HIGH);
    digitalWrite(PIN_BUZZER, HIGH); // active buzzer
    delay(blinkInterval);
    digitalWrite(PIN_RED, LOW);
    digitalWrite(PIN_BUZZER, LOW);
    delay(blinkInterval);
  }
  // After attack, show red briefly then go to green off? We'll leave green off —
  // you can choose to set green back on:
  // digitalWrite(PIN_GREEN, HIGH);
}

// mark safe: green ON, red OFF, buzzer off
void handleSafe() {
  digitalWrite(PIN_BUZZER, LOW);
  digitalWrite(PIN_RED, LOW);
  digitalWrite(PIN_GREEN, HIGH);
}

// quick test beep
void handleTest() {
  digitalWrite(PIN_RED, HIGH);
  digitalWrite(PIN_BUZZER, HIGH);
  delay(300);
  digitalWrite(PIN_BUZZER, LOW);
  digitalWrite(PIN_RED, LOW);
  digitalWrite(PIN_GREEN, HIGH);
}
