title: Sequence diagrams: who calls whom, and when
sum: Read time from top to bottom, draw one important flow in three minutes, and find the methods you forgot.
words: uml sequence diagram lifeline activation bar message synchronous asynchronous return self call alt opt loop par fragment actor object flow
code: ride ride
---
A class diagram shows *what is there*. A **sequence diagram** shows *what happens*, step by step: which object calls which method, in which order, and what comes back. You have already seen many of them on this site. Now you learn all of their signs.

> ex: A film script|"Anna rings the bell. Ben opens the door. Ben calls the dog." A script says who speaks to whom and in which order. The list of actors alone (the class diagram) does not tell you the story.

## The parts
We follow one ride with a rented e-scooter.

::useq The smallest story: start a ride
Anna:actor | app: RideApp | s7: Scooter
0>1: start(s7)
1>2: unlock()
2-->1: done
1-->0: ride 1 started
::

::stack How to read it
cols: Sign | Name | Meaning
{eth} Box or figure on top | Participant | An object (`app: RideApp` = name and class) or a person
{plain} Dotted line down | Lifeline | The time in which it exists. Time runs **down**
{tcp} Narrow bar | Activation | It is busy: its method is running
{good} Full arrow, filled head | Call | "Do this, I will wait"
{warm} Dotted arrow back | Answer | The result comes back
::

Rule for reading: start at the top left, follow the arrows down, and say each arrow aloud. "Anna tells the app: start scooter 7. The app tells the scooter: unlock."

## Every arrow is a method
This is the most useful fact of the lesson. An arrow with the text `unlock()` that **ends at** `Scooter` means: **the class** `Scooter` **has a method** `unlock()`. So the two diagrams check each other.

::uml The same classes, seen from above
RideApp@0,0 | + start(scooter): Ride | + stop(ride, minutes): int
Scooter@1.5,0 | + unlock() | + lock() | + battery(): int
record Ride@0,1 | + number: int
interface Payment@1.5,1 | + charge(cents)
RideApp 1 --> 0..* Scooter
RideApp ..> Ride: creates
RideApp --> Payment
::

If an arrow has no method in the class diagram, you forgot a method. If a public method never gets an arrow, perhaps nobody needs it.

## More kinds of messages
::useq Four special arrows
app: RideApp | s7: Scooter | ride: Ride | log: Log
0>1: battery()
1-->0: 80
0>0: checkBattery(80)
new 0>2: create
0>>3: write("ride started")
0: goes on without waiting for the log
::

- **A call to itself** (`checkBattery`): a private helper method.
- **Create**: the box starts lower, because the object did not exist before.
- **An open arrow head** (`write`): asynchronous. The sender does **not** wait for the answer. More about this in [Threads](threads.html).

## Frames: if, maybe, again
Real flows have decisions. A **frame** is a box around a part of the story, with a small word in the corner.

::useq alt: one of two ways, like if and else
Anna:actor | app: RideApp | s7: Scooter
0>1: start(s7)
1>2: battery()
2-->1: 80
alt [battery above 10]
1>2: unlock()
2-->1: done
1-->0: ride 1 started
else [battery too low]
1-->0: "please take another one"
end
::

::stack The four frames you need
cols: Word | In code | Example
{good} **alt** | `if ... else ...` | Battery is fine, or too low
{eth} **opt** | `if` without else | Only at night: switch on the light
{warm} **loop** | `for`, `while` | Every minute: read the position
{tcp} **par** | Two threads | Send the receipt and lock the scooter at the same time
::

::useq loop and opt together: end of the ride
Anna:actor | app: RideApp | s7: Scooter | pay: Payment
0>1: stop(ride 1, 17)
1>2: lock()
2-->1: done
loop [each full minute]
1>1: add 20 cents
end
opt [cents above 0]
1>3: charge(340)
3-->1: ok
end
1-->0: 340 cents
::

> warn: Not too many frames|One or two in a picture are fine. A frame inside a frame inside a frame is harder to read than the code. Draw the normal way first, then talk about the rest.

## From the picture to the code
The code is only the story written down. Compare it with the pictures above:

```java
interface Payment { void charge(int cents); }

class Scooter {
    private final int battery;
    private boolean locked = true;
    Scooter(int battery) { this.battery = battery; }
    int battery() { return battery; }
    void unlock() { locked = false; System.out.println("scooter: unlocked"); }
    void lock() { locked = true; System.out.println("scooter: locked"); }
    boolean isLocked() { return locked; }
}

record Ride(int number, Scooter scooter) { }

class RideApp {
    private final Payment payment;
    private int next = 1;
    RideApp(Payment payment) { this.payment = payment; }

    Ride start(Scooter scooter) {
        if (scooter.battery() <= 10) {                    // alt
            System.out.println("app: please take another one");
            return null;
        }
        scooter.unlock();
        return new Ride(next++, scooter);
    }

    int stop(Ride ride, int minutes) {
        ride.scooter().lock();
        int cents = 0;
        for (int i = 0; i < minutes; i++) cents += 20;    // loop
        if (cents > 0) payment.charge(cents);             // opt
        return cents;
    }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

class Payment(ABC):
    @abstractmethod
    def charge(self, cents: int) -> None: ...

class Scooter:
    def __init__(self, battery: int) -> None:
        self.battery = battery
        self.locked = True

    def unlock(self) -> None:
        self.locked = False
        print("scooter: unlocked")

    def lock(self) -> None:
        self.locked = True
        print("scooter: locked")

@dataclass(frozen=True)
class Ride:
    number: int
    scooter: Scooter

class RideApp:
    def __init__(self, payment: Payment) -> None:
        self._payment = payment
        self._next = 1

    def start(self, scooter: Scooter) -> Ride | None:
        if scooter.battery <= 10:  # alt
            print("app: please take another one")
            return None
        scooter.unlock()
        ride = Ride(self._next, scooter)
        self._next += 1
        return ride

    def stop(self, ride: Ride, minutes: int) -> int:
        ride.scooter.lock()
        cents = 0
        for _ in range(minutes):  # loop
            cents += 20
        if cents > 0:  # opt
            self._payment.charge(cents)
        return cents
```

```java
RideApp app = new RideApp(cents -> System.out.println("payment: " + cents + " cents"));
app.start(new Scooter(8));
Ride ride = app.start(new Scooter(80));
System.out.println("result: " + app.stop(ride, 17));
```
```python
class PrintPayment(Payment):
    def charge(self, cents: int) -> None:
        print(f"payment: {cents} cents")

app = RideApp(PrintPayment())
app.start(Scooter(8))
ride = app.start(Scooter(80))
assert ride is not None
print(f"result: {app.stop(ride, 17)}")
```
```text
app: please take another one
scooter: unlocked
scooter: locked
payment: 340 cents
result: 340
```

## How to draw one in three minutes
::steps The order that works on a whiteboard
Choose one flow | The most important one, such as "book a seat" | not all of them
Write the participants | From left to right in the order in which they join in | 3 to 5
Draw the good way | Calls down, answers back | no errors yet
Add one decision | The one that everybody will ask about | one alt
Compare with the classes | Is there a method for every arrow? | repair the class diagram
::

> tip: In the interview|Point at the picture while you explain your code: "Here the app asks for the battery before it unlocks." It also shows quickly **where two people can collide**: between a question ("is it free?") and the action ("take it").

::useq A sequence diagram makes a race visible
Anna:actor | s: Scooter | Ben:actor
0>1: free?
1-->0: yes
2>1: free?
1-->2: yes
0>1: unlock()
1-->0: done
2>1: unlock()
1-->2: done
1: two riders, one scooter!
::

This problem and its cure are the topic of [Locks](locks.html).

## The official words
| They say | It means |
| **Synchronous call** | The caller waits for the answer |
| **Combined fragment** | UML's name for a frame such as alt, opt or loop |
| **Interaction diagram** | The family name for diagrams that show who talks to whom |
| **Race condition** | Both ask "free?" before anybody has taken it |

!! Time runs down. An arrow is a call, a dotted arrow is the answer.
!! Every arrow is a method of the class at its end. So the two diagrams check each other.
!! I draw the good way first, then one decision. Five participants are enough.

?? What does a sequence diagram show that a class diagram does not?
The order in time: which object calls which method, and when.
?? What does the narrow bar on a lifeline mean?
The object is busy there. One of its methods is running.
?? An arrow `lock()` ends at `Scooter`. What must exist in the class diagram?
A method `lock()` in the class `Scooter`.
?? Which frame do you use for "only if the amount is above zero"?
opt, because there is no "else" part.
?? What is the difference between a filled and an open arrow head?
With a filled head the caller waits for the answer. With an open head it goes on at once.
