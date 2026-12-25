title: When something goes wrong
sum: Which errors you throw, which you answer with a normal "no", how an error travels, and how an object stays healthy when a step fails.
words: exception error handling throw raise try catch except finally optional null checked unchecked fail fast validation custom exception result with resource
code: bad good good who files
---
Every real program meets wrong input, empty lists and dead networks. In an interview, code that handles two or three of these cases shows more experience than a tenth class. This page gives you a small set of rules.

> ex: The swimming pool|A guest without a ticket is stopped **at the entrance**, not in the water. "The pool is full, come back at five" is no emergency, it is a normal answer. And when the alarm rings, the guard in the pool does not call the newspaper: they inform the office, and the office decides.

## Three kinds of trouble
We take the booking of a tennis court.

::stack What happened, and what is the right reaction?
cols: Kind | Example | Reaction
{hot} The caller made a mistake | Hour 25, an empty name | Throw an error at once, with a clear text
{good} A normal "no" | The court is already taken | A normal answer: `false`, an empty result, a reason
{warm} The world outside failed | The network is down, the disk is full | Throw an error. Somebody above decides: try again or tell the user
::

The middle row is the one people forget. If a thing happens every day, it is no error. An error (Java and Python say **exception**) is for things that should not happen.

## Bad code: silence
```java
import java.util.*;

class QuietCourt {
    private final String[] hours = new String[24];

    int book(int hour, String name) {
        try {
            if (hours[hour] != null) return -1;
            hours[hour] = name;
            return 1;
        } catch (Exception e) {
            return 0;                     // whatever it was
        }
    }
}

QuietCourt quiet = new QuietCourt();
System.out.println(quiet.book(25, "Anna") + " " + quiet.book(9, ""));
```
```python
class QuietCourt:
    def __init__(self) -> None:
        self._hours: list[str | None] = [None] * 24

    def book(self, hour: int, name: str) -> int:
        try:
            if self._hours[hour] is not None:
                return -1
            self._hours[hour] = name
            return 1
        except Exception:
            return 0                      # whatever it was

quiet = QuietCourt()
print(quiet.book(25, "Anna"), quiet.book(9, ""))
```
```text
0 1
```

What does `0` mean? What does `-1` mean? Who remembers to check? And hour 9 is now booked by nobody, because the empty name went through. A swallowed error is worse than a loud one: the damage shows up later, somewhere else.

## Better: check at the door, then act
::activity The order inside a good method
s:start@0,0
Is the input legal?:d@1,0
Throw, nothing was changed:bad@2,0
Is it possible now?:d@1,1
Answer "taken":hl@2,1
Change the data@1,2
Answer "booked":ok@2,2
s > Is the input legal?
Is the input legal? => Throw, nothing was changed: no
Is the input legal? > Is it possible now?: yes
Is it possible now? > Answer "taken": no
Is it possible now? > Change the data: yes
Change the data > Answer "booked"
::

First all checks, then all changes. If something is wrong, you stop **before** you touched anything. This is called *fail fast*: complain at the first moment, near the cause.

```java
import java.util.*;

class Court {
    private final Map<Integer, String> booked = new TreeMap<>();

    boolean book(int hour, String name) {
        if (hour < 8 || hour > 21)
            throw new IllegalArgumentException("we are open from 8 to 21, not at " + hour);
        if (name.isBlank())
            throw new IllegalArgumentException("a booking needs a name");
        return booked.putIfAbsent(hour, name) == null;     // false: taken, a normal answer
    }

    Optional<String> whoHas(int hour) { return Optional.ofNullable(booked.get(hour)); }
}
```
```python
class Court:
    def __init__(self) -> None:
        self._booked: dict[int, str] = {}

    def book(self, hour: int, name: str) -> bool:
        if not 8 <= hour <= 21:
            raise ValueError(f"we are open from 8 to 21, not at {hour}")
        if not name.strip():
            raise ValueError("a booking needs a name")
        if hour in self._booked:
            return False                                   # taken, a normal answer
        self._booked[hour] = name
        return True

    def who_has(self, hour: int) -> str | None:
        return self._booked.get(hour)
```

```java
Court court = new Court();
System.out.println(court.book(9, "Anna") ? "booked" : "taken");
System.out.println(court.book(9, "Ben") ? "booked" : "taken");
System.out.println(court.whoHas(10).orElse("free"));
try {
    court.book(25, "Cara");
} catch (IllegalArgumentException e) {
    System.out.println("Sorry: " + e.getMessage());
}
```
```python
court = Court()
print("booked" if court.book(9, "Anna") else "taken")
print("booked" if court.book(9, "Ben") else "taken")
print(court.who_has(10) or "free")
try:
    court.book(25, "Cara")
except ValueError as e:
    print(f"Sorry: {e}")
```
```text
booked
taken
free
Sorry: we are open from 8 to 21, not at 25
```

## How an error travels
An error jumps out of the method, then out of the method that called it, and so on, until somebody catches it. If nobody does, the program ends.

::useq The error passes the middle and stops at the edge
Screen | bookings: BookingService | court: Court
0>1: reserve("Cara", 25)
1>2: book(25, "Cara")
2-->1: throws "we are open from 8 to 21"
1: does not catch it. It cannot help
1-->0: the error goes on
0: catches it and shows a friendly text
::

**Catch an error only where you can do something about it.** Usually that is at the edge of the program: the screen, the web entrance, the main loop. In the middle, let it pass.

::stack What can you do about it?
cols: Place | Can it help? | So
{good} The screen, the web entrance | Yes: tell the user in simple words | Catch here
{good} The code that calls another server | Yes: wait and try once more | Catch, try again, then give up
{hot} Everything in between | No | Do not catch, let it pass
::

## Your own error types
Sometimes the caller must tell two problems apart. Then give the error a name of its own. It should also say *what* happened, with the numbers.

```java
class NotEnoughCredit extends RuntimeException {
    NotEnoughCredit(int needed, int have) {
        super("you need " + needed + " credits, you have " + have);
    }
}

class Wallet {
    private int credits = 3;
    void pay(int price) {
        if (price > credits) throw new NotEnoughCredit(price, credits);
        credits -= price;
    }
}

try {
    new Wallet().pay(5);
} catch (NotEnoughCredit e) {
    System.out.println(e.getMessage());
}
```
```python
class NotEnoughCredit(Exception):
    def __init__(self, needed: int, have: int) -> None:
        super().__init__(f"you need {needed} credits, you have {have}")

class Wallet:
    def __init__(self) -> None:
        self._credits = 3

    def pay(self, price: int) -> None:
        if price > self._credits:
            raise NotEnoughCredit(price, self._credits)
        self._credits -= price

try:
    Wallet().pay(5)
except NotEnoughCredit as e:
    print(e)
```
```text
you need 5 credits, you have 3
```

::tree The family of errors in Java. Yours stands at the bottom right
Throwable
  Error
    OutOfMemoryError~
  Exception
    IOException
    RuntimeException*
      IllegalArgument^Exception*
      IllegalState^Exception*
      NotEnoughCredit*
::

> note: Two families in Java|*Checked* errors (like `IOException`) must be caught or announced, the compiler insists on it. *Unchecked* ones (children of `RuntimeException`) need not. In an interview use unchecked ones, the code stays short. Python has only this second kind.

## Clean up in any case
If you opened something (a file, a lock, a connection), you must close it, also when an error jumps out in the middle. Java has `try (...)`, Python has `with`.

```java
class Door implements AutoCloseable {
    Door() { System.out.println("open"); }
    @Override public void close() { System.out.println("closed"); }
}

try (Door door = new Door()) {
    System.out.println("carry the sofa");
    throw new IllegalStateException("too heavy");
} catch (IllegalStateException e) {
    System.out.println("problem: " + e.getMessage());
}
```
```python
class Door:
    def __enter__(self) -> "Door":
        print("open")
        return self

    def __exit__(self, *error: object) -> None:
        print("closed")

try:
    with Door():
        print("carry the sofa")
        raise RuntimeError("too heavy")
except RuntimeError as e:
    print(f"problem: {e}")
```
```text
open
carry the sofa
closed
problem: too heavy
```

::lanes The door closes, although the work failed
x: open, carry, error, closed, handled
lane Door :: 0-3 is open:cool; 3-4 closed:ok
lane Work :: 0-2 carrying the sofa; 2-4 stopped:hot
mark 2: too heavy
::

## Two steps that belong together
Pay, then book. If booking fails after the payment, the guest has paid for nothing. The object must not stay half-changed.

::stack Three ways to avoid a half-finished change
cols: Way | How | Good when
{good} Check first | Ask everything before you change anything | Nearly always. Start with this
{tcp} Do the risky step first | Reserve the court, then take the money | One step can fail, the other cannot
{warm} Undo | If step 2 fails, take back step 1 | Both steps can fail, for example with an outside company
::

> tip: In the interview|Write two real checks, not ten. Say aloud: "I check the hour and the name at the entrance. A taken court is a normal answer. Everything else I let pass up to the caller." That is enough.

## The official words
| They say | It means |
| **Exception handling** | Catching an error and reacting to it |
| **Validation** | Checking the input at the entrance |
| **Precondition** | What must be true before the call, such as an hour from 8 to 21 |
| **Propagate** | The error goes on to the caller, because nobody here catches it |
| **finally** | The part that runs in any case, also after an error |
| **Stack trace** | The list of calls that shows where the error happened |

!! Wrong input is an error and I throw it at once. "Already taken" is a normal answer and I return it.
!! I check everything first and change the data afterwards, so a failed call leaves the object as it was.
!! I catch an error only where I can do something about it, usually at the edge of the program.

?? When do you throw an error, and when do you return false?
Throw when something should never happen, like hour 25. Return a normal answer when it happens every day, like a court that is taken.
?? What is wrong with `catch (Exception e) { return 0; }`?
The reason is lost. The program goes on with wrong data, and the damage appears later in another place.
?? What does "fail fast" mean?
Check the input at the beginning and complain at once, near the cause, before any data has been changed.
?? Who should catch an error?
The place that can react: show a message, try again, use another way. All others let it pass.
?? How do you make sure that a file or a lock is given back after an error?
With `try (...)` in Java or `with` in Python. They close the resource in any case.
