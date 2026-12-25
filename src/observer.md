title: Observer: tell everybody who signed up
sum: One event, many listeners, and the sender knows none of them by name. With the traps that interviews ask about.
words: observer pattern publish subscribe listener event subject notify push pull callback unsubscribe memory leak event bus topic notification
code: bad good good
---
Something happens, and several others want to react. The **observer** pattern keeps a list: whoever is interested **signs up**. When the event comes, everybody on the list is told. The sender does not know who they are or what they do with the news.

> ex: The newsletter of a cinema|You leave your address, and every Thursday the new programme arrives. The cinema does not know whether you read it, print it or throw it away. If you do not want it any more, you sign off. The cinema does not have to be rebuilt for each new reader.

## The problem: the sender knows everybody
A sensor in a flower pot measures how wet the earth is. When it is dry, the phone should ring.

```java
class Phone { void ring(String t) { System.out.println("phone: " + t); } }
class Pump { void water(int ml) { System.out.println("pump: " + ml + " ml"); } }

class SoilSensor {
    private final Phone phone = new Phone();
    private final Pump pump = new Pump();                 // added in May
    // private final Diary diary ...                       // wanted in June

    void measured(int percent) {
        if (percent < 20) {
            phone.ring("the basil is dry");
            pump.water(150);
        }
    }
}

new SoilSensor().measured(12);
```
```python
class Phone:
    def ring(self, text: str) -> None:
        print(f"phone: {text}")

class Pump:
    def water(self, ml: int) -> None:
        print(f"pump: {ml} ml")

class SoilSensor:
    def __init__(self) -> None:
        self._phone = Phone()
        self._pump = Pump()  # added in May
        # self._diary = ...  # wanted in June

    def measured(self, percent: int) -> None:
        if percent < 20:
            self._phone.ring("the basil is dry")
            self._pump.water(150)

SoilSensor().measured(12)
```
```text
phone: the basil is dry
pump: 150 ml
```

The sensor is a small thing that measures. Why does it know phones, pumps and diaries? Each new wish opens it again. And you cannot use it in a garden without a pump.

## The pattern
::uml The sensor knows only "somebody who listens"
SoilSensor:hl@0,0 | - listeners: List | + signUp(l) | + signOff(l) | + measured(percent)
interface DryListener@1.6,0 | + onDry(e: DryEvent)
record DryEvent@3,0 | + plant: String | + percent: int
PhoneAlarm@0.6,1 | Pump@1.6,1 | Diary:new@2.6,1
SoilSensor 1 o--> 0..* DryListener: tells
DryListener ..> DryEvent
PhoneAlarm ..|> DryListener
Pump ..|> DryListener
Diary ..|> DryListener
::

- **Subject**: the one that has news. It keeps the list (`SoilSensor`).
- **Observer**: the interface of those who want to know (`DryListener`).
- **Event**: a small object with everything the listeners need (`DryEvent`).

```java
import java.util.*;
import java.util.concurrent.*;

record DryEvent(String plant, int percent) { }

interface DryListener { void onDry(DryEvent e); }

class SoilSensor {
    private final String plant;
    private final List<DryListener> listeners = new CopyOnWriteArrayList<>();
    private boolean dry = false;
    SoilSensor(String plant) { this.plant = plant; }

    void signUp(DryListener l) { listeners.add(l); }
    void signOff(DryListener l) { listeners.remove(l); }

    void measured(int percent) {
        boolean before = dry;
        dry = percent < 20;
        if (dry && !before) tellAll(new DryEvent(plant, percent));   // only when it changes
    }

    private void tellAll(DryEvent e) {
        for (DryListener l : listeners) {
            try { l.onDry(e); }
            catch (RuntimeException ex) {
                System.out.println("skipped: " + ex.getMessage());
            }
        }
    }
}

class PhoneAlarm implements DryListener {
    @Override public void onDry(DryEvent e) {
        System.out.println("phone: " + e.plant() + " is dry");
    }
}
class Pump implements DryListener {
    @Override public void onDry(DryEvent e) {
        System.out.println("pump: " + (50 - e.percent()) * 4 + " ml");
    }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

@dataclass(frozen=True)
class DryEvent:
    plant: str
    percent: int

class DryListener(ABC):
    @abstractmethod
    def on_dry(self, e: DryEvent) -> None: ...

class SoilSensor:
    def __init__(self, plant: str) -> None:
        self._plant = plant
        self._listeners: list[DryListener] = []
        self._dry = False

    def sign_up(self, listener: DryListener) -> None:
        self._listeners.append(listener)

    def sign_off(self, listener: DryListener) -> None:
        self._listeners.remove(listener)

    def measured(self, percent: int) -> None:
        before = self._dry
        self._dry = percent < 20
        if self._dry and not before:  # only when it changes
            self._tell_all(DryEvent(self._plant, percent))

    def _tell_all(self, e: DryEvent) -> None:
        for listener in list(self._listeners):  # a copy: the list may change
            try:
                listener.on_dry(e)
            except RuntimeError as ex:
                print(f"skipped: {ex}")

class PhoneAlarm(DryListener):
    def on_dry(self, e: DryEvent) -> None:
        print(f"phone: {e.plant} is dry")

class Pump(DryListener):
    def on_dry(self, e: DryEvent) -> None:
        print(f"pump: {(50 - e.percent) * 4} ml")
```

```java
SoilSensor sensor = new SoilSensor("basil");
PhoneAlarm phone = new PhoneAlarm();
sensor.signUp(phone);
sensor.signUp(e -> { throw new IllegalStateException("diary is full"); });
sensor.signUp(new Pump());

sensor.measured(35);                                      // wet enough: silence
sensor.measured(12);                                      // dry: tell everybody
sensor.measured(11);                                      // still dry: no second alarm
sensor.signOff(phone);
sensor.measured(60);
sensor.measured(15);                                      // dry again, without the phone
```
```python
class FullDiary(DryListener):
    def on_dry(self, e: DryEvent) -> None:
        raise RuntimeError("diary is full")

sensor = SoilSensor("basil")
phone = PhoneAlarm()
sensor.sign_up(phone)
sensor.sign_up(FullDiary())
sensor.sign_up(Pump())

sensor.measured(35)  # wet enough: silence
sensor.measured(12)  # dry: tell everybody
sensor.measured(11)  # still dry: no second alarm
sensor.sign_off(phone)
sensor.measured(60)
sensor.measured(15)  # dry again, without the phone
```
```text
phone: basil is dry
skipped: diary is full
pump: 152 ml
skipped: diary is full
pump: 140 ml
```

::useq First sign up, later get the news
s: SoilSensor | phone: PhoneAlarm | pump: Pump
1>0: signUp(phone)
0-->1: ok
2>0: signUp(pump)
0-->2: ok
0: measured 12 percent
0>1: onDry(basil, 12)
1-->0: done
0>2: onDry(basil, 12)
2-->0: done
::

## Tell only when something changes
The sensor measures every minute. If it shouted "dry!" each minute, the phone would ring all night. So it remembers the last state and tells only the **change**.

::cells Six measurements, two messages
row Percent: 35, 12, 11, 60, 45, 15
row Dry?: no, yes, yes, no, no, yes
row Tell?: :dim, tell:hot, :dim, :dim, :dim, tell:hot
::

## Push or pull?
::stack How does the listener get the details?
cols: | Push | Pull
{good} How | The event carries the values | The event says only "look", the listener asks back
{tcp} Good | Simple, no way back needed | Small event, everybody takes what they need
{warm} Bad | The event may carry too much | The value may have changed in the meantime
{plain} Rule | Take this one, with a small event object | When the data is very large
::

## Four traps that interviewers love
1. **Forgotten to sign off.** The list still holds an object that nobody needs. It stays in memory, and it still reacts. This is a common memory leak. A screen that closes must sign off.
2. **The list changes during the loop.** A listener signs off while the sensor walks through the list. That gives an error, so walk through a copy (`CopyOnWriteArrayList`, or `list(...)` in Python).
3. **One listener fails.** Without `try`, the listeners behind it hear nothing.
4. **One listener is slow.** The sensor waits for it. If somebody sends an email, put the work into a queue and let a [worker thread](producer-consumer.html) do it.

::flow Trap 1: the screen is closed, but the list still holds it
SoilSensor:s@0,0.5 | list of listeners:st@1.4,0.5
Phone alarm:ok@3,0 | Old screen (closed):bad@3,1
SoilSensor -- list of listeners
list of listeners > Phone alarm: told
list of listeners => Old screen (closed): still told
::

::lanes A slow listener makes everybody wait. A queue helps
x: 0 s, 1 s, 2 s, 3 s
lane Direct :: 0-0.5 phone:ok; 0.5-2.5 mail, slow:hot; 2.5-3 pump:dim
lane With a queue :: 0-0.5 phone:ok; 0.5-1 pump:ok
lane Worker :: 0.5-2.5 mail:warm
::

> note: The order is not promised|Do not build logic such as "the pump runs after the phone". If the order matters, it is not an observer. Then one object should call the steps in order.

## From observer to pub-sub
In the observer pattern the sender keeps the list itself. If a third object stands in between, with **topics**, sender and receiver do not know each other at all. This is called *publish and subscribe*.

::flow The list moves out of the sender
Sensor:s@0,0 | Phone:s@2.6,0
Sensor 1:s@0,1 | Topic "dry plants":q@1.3,1.5 | Phone#2:s@2.6,1
Sensor 2:s@0,2 | Diary:s@2.6,2
Sensor > Phone: observer
Sensor 1 > Topic "dry plants"
Sensor 2 > Topic "dry plants"
Topic "dry plants" > Phone#2
Topic "dry plants" > Diary
::

The full version of this is a design question of its own: [Design a pub-sub system](design-pub-sub.html).

## In design questions
Notifications, live cricket scores, stock prices, "the seat is free again", a display in the parking lot that shows free places. The words to listen for: *when ... then inform*, *live*, *follow*, *subscribe*.

In Java, the old classes `Observer` and `Observable` are marked as outdated since version 9: write your own small interface as above.

> tip: Short and strong|"The parking lot does not know the display. It has a list of listeners and tells them when a spot changes. The display signs up." Then add one trap: "I walk through a copy of the list, so that somebody can sign off meanwhile."

## The official words
| They say | It means |
| **Publisher, subscriber** | The one who tells, and the one who signed up |
| **Unsubscribe** | To sign off |
| **Callback** | A function that you hand in and that is called later |
| **Notify** | To tell everybody on the list |
| **Event bus** | One shared place where events arrive and are passed on |
| **Loose coupling** | The sensor knows only the interface of its listeners |

!! The subject keeps a list of listeners and tells all of them when something happens.
!! It knows only the interface, so new listeners need no change in the subject.
!! Traps: forgotten sign-off, a list that changes, a listener that fails or is slow.

?? What does the subject know about its observers?
Only that they have the method of the interface. Not who they are or what they do.
?? Why does the sensor tell only when the state changes?
Otherwise the phone would ring at every measurement while the earth stays dry.
?? What happens if a listener never signs off?
It stays in the list and in memory, and it still reacts. This is a memory leak.
?? Why do we walk through a copy of the list?
Because a listener may sign up or off while the sensor is telling everybody.
?? What is the difference between observer and pub-sub?
In the observer pattern the sender keeps the list. In pub-sub a third part with topics stands in between, and both sides do not know each other.
