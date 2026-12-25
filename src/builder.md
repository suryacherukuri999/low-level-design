title: Builder: many values, one clear sentence
sum: Build an object with optional parts step by step, check it once at the end, and never change it again.
words: builder pattern optional parameters telescoping constructor fluent interface immutable build validation director keyword arguments default values
code: bad good good py
---
Some objects have two values that must be there and ten that **may** be there. With a normal constructor this becomes a riddle. A **builder** collects the values one by one, each with its name, and makes the finished object at the end.

> ex: Ordering a sandwich|"Dark bread. With cheese. No onions. Extra tomato. That's all." You say what you want, in any order, and only what matters to you. At "that's all" it is made. Nobody asks you for a list of twelve yes-or-no answers.

## The problem: which "true" is which?
An email needs a receiver and a text. It *may* have a subject, a copy to somebody, a file, a time when it should be sent, and "urgent".

```java
record Mail(String to, String text, String subject, String copyTo,
            String file, int sendHour, boolean urgent) { }

Mail m = new Mail("anna@example.org", "See you at 8", null, null, null, -1, true);
System.out.println(m.urgent() + " " + m.subject());
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Mail:
    to: str
    text: str
    subject: str | None
    copy_to: str | None
    file: str | None
    send_hour: int
    urgent: bool

m = Mail("anna@example.org", "See you at 8", None, None, None, -1, True)
print(str(m.urgent).lower(), "null" if m.subject is None else m.subject)
```
```text
true null
```

::note Read this call aloud
new Mail("anna@...", "See you at 8", || Fine, two texts. But which one is the receiver?
null, null, null, || Three times nothing. Which three?
-1, || Minus one what?
true) || True what?
::

The compiler does not help: swap two texts and it is still happy. Two "cures" that make it worse:

- **Many constructors**: one with 2 values, one with 3, one with 4 ... People call this the *telescope*, because each one is a little longer than the one before.
- **Empty object and setters**: `m.setTo(...)`, `m.setText(...)`. Now there is a half-finished mail between the lines, and it can be changed later by anybody.

::bars Constructors you would need for every combination of optional values
2 optional values | 4 | 4
3 optional values | 8 | 8
4 optional values | 16 | 16 | warm
5 optional values | 32 | 32 | hot
::

## The idea
A helper object, the builder, collects the values. It has one method for each value, and each method returns the builder again. So the calls can be written as a chain. The last call, `build()`, checks everything and creates the real object, which never changes afterwards.

::uml The builder collects, the mail is finished
Mail:ok@1.5,0 | - to: String | - text: String | - subject: String | - urgent: boolean | - Mail(b: Builder)
Builder:hl@0,0 | - to, text, subject, urgent | + subject(s): Builder | + urgent(): Builder | + build(): Mail
Builder ..> Mail: build() makes it
::

```java
class Mail {
    private final String to, text, subject, file;
    private final int sendHour;                           // -1 = now
    private final boolean urgent;

    private Mail(Builder b) {
        to = b.to; text = b.text; subject = b.subject; file = b.file;
        sendHour = b.sendHour; urgent = b.urgent;
    }

    static Builder to(String to, String text) { return new Builder(to, text); }

    @Override public String toString() {
        return (urgent ? "URGENT " : "") + "[" + subject + "] to " + to + ": " + text
            + (file == null ? "" : " +" + file)
            + (sendHour < 0 ? "" : " at " + sendHour + ":00");
    }

    static class Builder {
        private final String to, text;                    // must be there
        private String subject = "(no subject)", file;    // may be there
        private int sendHour = -1;
        private boolean urgent;

        private Builder(String to, String text) { this.to = to; this.text = text; }

        Builder subject(String s) { subject = s; return this; }
        Builder attach(String f) { file = f; return this; }
        Builder sendAt(int hour) { sendHour = hour; return this; }
        Builder urgent() { urgent = true; return this; }

        Mail build() {
            if (!to.contains("@")) throw new IllegalStateException("bad address " + to);
            if (urgent && sendHour >= 0)
                throw new IllegalStateException("urgent mails are sent now");
            return new Mail(this);
        }
    }
}
```
```python
class Mail:
    def __init__(self, b: "MailBuilder") -> None:
        self._to = b.to
        self._text = b.text
        self._subject = b.subject_text
        self._file = b.file
        self._send_hour = b.send_hour
        self._urgent = b.is_urgent

    def __str__(self) -> str:
        return (("URGENT " if self._urgent else "")
                + f"[{self._subject}] to {self._to}: {self._text}"
                + (f" +{self._file}" if self._file else "")
                + (f" at {self._send_hour}:00" if self._send_hour is not None else ""))

class MailBuilder:
    def __init__(self, to: str, text: str) -> None:
        self.to, self.text = to, text  # must be there
        self.subject_text = "(no subject)"  # may be there
        self.file: str | None = None
        self.send_hour: int | None = None
        self.is_urgent = False

    def subject(self, s: str) -> "MailBuilder":
        self.subject_text = s
        return self

    def attach(self, f: str) -> "MailBuilder":
        self.file = f
        return self

    def send_at(self, hour: int) -> "MailBuilder":
        self.send_hour = hour
        return self

    def urgent(self) -> "MailBuilder":
        self.is_urgent = True
        return self

    def build(self) -> Mail:
        if "@" not in self.to:
            raise ValueError(f"bad address {self.to}")
        if self.is_urgent and self.send_hour is not None:
            raise ValueError("urgent mails are sent now")
        return Mail(self)
```

Now the call reads like a sentence, and only mentions what matters:

```java
System.out.println(Mail.to("anna@example.org", "See you at 8").urgent().build());
System.out.println(Mail.to("ben@example.org", "Photos of the trip")
    .subject("Sunday").attach("trip.zip").sendAt(18).build());
try {
    Mail.to("cara@example.org", "Help!").urgent().sendAt(9).build();
} catch (IllegalStateException e) {
    System.out.println("refused: " + e.getMessage());
}
```
```python
print(MailBuilder("anna@example.org", "See you at 8").urgent().build())
print(MailBuilder("ben@example.org", "Photos of the trip")
      .subject("Sunday").attach("trip.zip").send_at(18).build())
try:
    MailBuilder("cara@example.org", "Help!").urgent().send_at(9).build()
except ValueError as e:
    print(f"refused: {e}")
```
```text
URGENT [(no subject)] to anna@example.org: See you at 8
[Sunday] to ben@example.org: Photos of the trip +trip.zip at 18:00
refused: urgent mails are sent now
```

::useq Every step returns the builder, only build() returns a mail
You:actor | b: Builder | m: Mail
0>1: subject("Sunday")
1-->0: the builder again
0>1: sendAt(18)
1-->0: the builder again
0>1: build()
1>1: check everything
new 1>2: create
1-->0: the finished mail
::

::tables What the builder has collected after each call (for Ben's mail)
[builder] call, subject, file, hour, urgent
to(...), (no subject), none, now, no
.subject(...), Sunday, none, now, no
.attach(...), Sunday, trip.zip, now, no
.sendAt(18), Sunday, trip.zip, 18, no !new
::

## Three good things at once
::stack What you win
cols: | Before | With a builder
{good} Reading | `null, null, -1, true` | `.urgent()`, `.sendAt(18)`
{eth} Checking | Spread over setters, or nowhere | One place: `build()`
{tcp} Safety | The object can be half finished | It exists only when it is complete, and never changes
::

## In Python you often do not need it
Python can name values directly in the call, and give them defaults. That solves the biggest part of the problem without a second class:

```java
record Tea(String kind, int minutes, boolean milk) {
    static Tea of(String kind) { return new Tea(kind, 3, false); }
    Tea withMilk() { return new Tea(kind, minutes, true); }
    Tea minutes(int m) { return new Tea(kind, m, milk); }
}

System.out.println(Tea.of("mint").minutes(5));
```
```python
from dataclasses import dataclass, replace

@dataclass(frozen=True)
class Tea:
    kind: str
    minutes: int = 3
    milk: bool = False

    def __str__(self) -> str:
        milk = str(self.milk).lower()
        return f"Tea[kind={self.kind}, minutes={self.minutes}, milk={milk}]"

mint = Tea("mint", minutes=5)  # only what differs, with its name
with_milk = replace(mint, milk=True)  # a changed copy
print(mint)
```
```text
Tea[kind=mint, minutes=5, milk=false]
```

The Java part shows the same idea for small objects: methods that return a **changed copy**. For a real builder in Python you need a stronger reason: a check over several values, or many steps that arrive one after the other.

## Relatives and limits
::stack When to use what
cols: Situation | Good tool | Why
{plain} 2 or 3 values, all needed | Constructor | Short and clear
{eth} One or two optional values | A second constructor, or defaults | No extra class
{good} Four or more optional values | Builder | Names, checks, a finished object
{warm} Fixed recipes such as "weekly report mail" | A method that uses the builder | The book calls this person the *director*
::

You know builders already: `StringBuilder` in Java collects text and makes the finished string with `toString()`. `HttpRequest.newBuilder()` in Java works exactly as shown here.

> warn: The price|Every value stands in three places: builder field, builder method, real field. For three values that is a bad deal. Do not write builders for everything.

> tip: In a design question|Good places: a `Pizza` or `Coffee` with toppings, a search `Query` with filters, a `Notification` with optional parts. Write only two or three builder methods and say: "the others look the same".

## The official words
| They say | It means |
| **Fluent interface** | Calls in a chain that read like a sentence |
| **Method chaining** | Every method returns the builder, so the next call can follow |
| **Immutable** | The finished mail never changes |
| **Telescoping constructor** | The official name of the telescope: ever longer constructors |
| **Keyword argument** | A value with its name in the call, such as `urgent=True` |
| **Validation** | The check in `build()` whether the values fit together |

!! A builder names every optional value and builds the object at the end.
!! build() is the one place for checks. After it, the object is complete and never changes.
!! With two or three values a constructor is better. In Python, named values often do the job.

?? Which problem does a builder solve?
Constructors with many, partly optional values, where nobody knows which value is which.
?? Why does each builder method return the builder itself?
So that the calls can be written as a chain.
?? Where do you check whether the values fit together?
In `build()`, once, when all values are known.
?? Why is an empty object with setters not as good?
It can be used half finished, and anybody can change it later.
?? Why do Python programs need fewer builders?
Values can be named in the call and can have defaults.
